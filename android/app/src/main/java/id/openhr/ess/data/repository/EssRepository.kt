package id.openhr.ess.data.repository

import android.os.Build
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.model.*
import id.openhr.ess.data.remote.ApiClient
import id.openhr.ess.data.remote.ApiException

data class SyncResult(
    val synced: Int,
    val failed: Int,
    val geofenceBlockedItems: List<OfflineClockRecord> = emptyList()
)

class EssRepository(
    private val apiClient: ApiClient,
    private val sessionStore: SessionStore
) {
    private val api get() = apiClient.api
    private val attendanceCache = mutableMapOf<String, MyAttendanceResponse>()
    var cachedPayslips: List<PayslipSummaryItem>? = null
        private set
    var cachedProfile: EmployeeProfile? = null
        private set
    var cachedLeaveBalances: List<LeaveBalanceItem>? = null
        private set
    var cachedLeaveRequests: List<LeaveRequestItem>? = null
        private set
    var cachedOvertimeRequests: List<OvertimeRequestItem>? = null
        private set
    var cachedKasbonRequests: List<KasbonItem>? = null
        private set
    private val reimbursementCache = mutableMapOf<String, List<ReimbursementItem>>()
    private var cachedLeaveTypesMeta: Pair<List<LeaveTypeItem>, Long>? = null
    private var cachedTaskMeta: Pair<TaskMetaResponse, Long>? = null
    private var cachedDirectoryMeta: Pair<List<DirectoryEmployeeItem>, Long>? = null
    private val metaTtlMs = 60_000L

    fun getCachedMyAttendance(month: String): MyAttendanceResponse? = attendanceCache[month]
    fun getCachedReimbursements(month: String): List<ReimbursementItem>? = reimbursementCache[month]

    private suspend fun <T> safeCall(block: suspend () -> T): Result<T> {
        return try {
            Result.success(block())
        } catch (t: Throwable) {
            Result.failure(apiClient.parseError(t))
        }
    }

    sealed class LoginOutcome {
        data class Authenticated(val user: UserSession) : LoginOutcome()
        data class Requires2fa(val challengeToken: String, val email: String?) : LoginOutcome()
    }

    suspend fun login(email: String, password: String): Result<LoginOutcome> = safeCall {
        val deviceLabel = "${Build.MANUFACTURER} ${Build.MODEL}".take(100)
        val response = api.login(
            LoginRequest(
                email = email.trim(),
                password = password,
                client = "mobile",
                deviceLabel = deviceLabel
            )
        )
        if (response.requires2fa && !response.challengeToken.isNullOrBlank()) {
            LoginOutcome.Requires2fa(response.challengeToken, response.email)
        } else {
            val token = response.token ?: throw IllegalStateException("Token missing")
            val user = response.user ?: throw IllegalStateException("User missing")
            sessionStore.saveSession(token, user, response.refreshToken)
            LoginOutcome.Authenticated(user)
        }
    }

    suspend fun verify2faLogin(challengeToken: String, code: String): Result<UserSession> = safeCall {
        val deviceLabel = "${Build.MANUFACTURER} ${Build.MODEL}".take(100)
        val response = api.verify2faLogin(
            Verify2faLoginRequest(
                challengeToken = challengeToken,
                code = code.trim(),
                client = "mobile",
                deviceLabel = deviceLabel
            )
        )
        val token = response.token ?: throw IllegalStateException("Token missing")
        val user = response.user ?: throw IllegalStateException("User missing")
        sessionStore.saveSession(token, user, response.refreshToken)
        user
    }

    suspend fun get2faStatus(): Result<TwoFactorStatusResponse> = safeCall { api.get2faStatus() }
    suspend fun setup2fa(): Result<TwoFactorSetupResponse> = safeCall { api.setup2fa() }
    suspend fun verifySetup2fa(code: String): Result<TwoFactorVerifySetupResponse> = safeCall {
        api.verifySetup2fa(TwoFactorVerifySetupBody(code.trim()))
    }
    suspend fun disable2fa(password: String, code: String): Result<String> = safeCall {
        api.disable2fa(TwoFactorDisableBody(password, code.trim())).message
    }

    suspend fun changePassword(currentPassword: String, newPassword: String): Result<String> = safeCall {
        api.changePassword(ChangePasswordRequest(currentPassword, newPassword)).message
    }

    suspend fun logout() {
        val refreshToken = sessionStore.getRefreshToken()
        sessionStore.clearSession()
        cachedLeaveTypesMeta = null
        cachedTaskMeta = null
        cachedDirectoryMeta = null
        cachedFeed = emptyList()
        cachedDirectory = emptyList()
        cachedTravel = emptyList()
        cachedTickets = emptyList()
        attendanceCache.clear()
        reimbursementCache.clear()
        if (!refreshToken.isNullOrBlank()) {
            runCatching { api.logout(LogoutRequest(refreshToken)) }
        }
    }

    suspend fun getPublicCompany(): Result<PublicCompany?> = safeCall {
        api.getPublicCompany().company?.also { comp ->
            sessionStore.saveCompanyBranding(comp.name, comp.logo_url, comp.primary_color)
            comp.modules?.let { sessionStore.saveModules(it) }
        }
    }

    suspend fun getPublicAppVersion(): Result<PublicAppVersionResponse> = safeCall {
        api.getPublicAppVersion()
    }

    suspend fun getAttendanceBranch(): Result<BranchInfo?> = safeCall {
        api.getAttendanceBranch().branch?.also { sessionStore.saveCachedBranch(it) }
    }

    suspend fun getAttendanceSettings(): Result<AttendanceSettingsResponse> = safeCall {
        api.getAttendanceSettings().also { sessionStore.saveCachedSettings(it) }
    }

    suspend fun getTodayAttendance(date: String): Result<List<TodayAttendanceRecord>> = safeCall {
        api.getTodayAttendance(date).records
    }

    suspend fun clockAttendance(request: ClockRequest): Result<ClockResponse> = safeCall {
        api.clockAttendance(request)
    }

    suspend fun syncOfflineQueue(geofenceReasonsById: Map<String, String> = emptyMap()): SyncResult {
        val queue = sessionStore.offlineQueueFlow.value
        if (queue.isEmpty()) return SyncResult(0, 0)

        val nonRetryable = setOf(
            "ALREADY_CLOCKED_IN",
            "ALREADY_CLOCKED_OUT",
            "NOT_CLOCKED_IN",
            "MOCK_LOCATION_BLOCKED",
            "ROOTED_DEVICE_BLOCKED",
            "DEVICE_MISMATCH",
            "INVALID_OFFLINE_TIMESTAMP",
            "SUSPICIOUS_TELEPORT"
        )
        val remaining = mutableListOf<OfflineClockRecord>()
        val geofenceNeeded = mutableListOf<OfflineClockRecord>()
        var synced = 0
        var failed = 0

        for (item in queue) {
            val reason = geofenceReasonsById[item.id] ?: item.geofence_reason
            val req = ClockRequest(
                type = item.type,
                latitude = item.latitude,
                longitude = item.longitude,
                photo_base64 = item.photo_base64,
                geofence_reason = reason,
                device_timestamp = item.device_timestamp,
                local_date = item.local_date,
                local_time = item.local_time,
                is_offline_sync = 1,
                security = item.security
            )

            try {
                api.clockAttendance(req)
                synced++
            } catch (t: Throwable) {
                val err = apiClient.parseError(t)
                when {
                    err.errorCode in nonRetryable -> {
                        failed++
                    }
                    err.errorCode == "OUT_OF_GEOFENCE" && reason.isNullOrBlank() -> {
                        failed++
                        geofenceNeeded += item
                        remaining += item
                    }
                    else -> {
                        failed++
                        remaining += item.copy(geofence_reason = reason)
                    }
                }
            }
        }

        sessionStore.replaceOfflineQueue(remaining)
        return SyncResult(synced = synced, failed = failed, geofenceBlockedItems = geofenceNeeded)
    }

    suspend fun getMyAttendance(month: String): Result<MyAttendanceResponse> = safeCall {
        api.getMyAttendance(month).also { attendanceCache[month] = it }
    }

    suspend fun requestAttendanceCorrection(req: AttendanceCorrectionRequest): Result<String> = safeCall {
        api.requestAttendanceCorrection(req).message
    }

    suspend fun getLeaveTypes(forceRefresh: Boolean = false): Result<List<LeaveTypeItem>> = safeCall {
        val now = System.currentTimeMillis()
        val cached = cachedLeaveTypesMeta
        if (!forceRefresh && cached != null && cached.second > now) {
            return@safeCall cached.first
        }
        api.getLeaveTypes().leaveTypes.also {
            cachedLeaveTypesMeta = it to (now + metaTtlMs)
        }
    }

    suspend fun getLeaveBalances(): Result<List<LeaveBalanceItem>> = safeCall {
        api.getLeaveBalances().balances.also { cachedLeaveBalances = it }
    }

    suspend fun getLeaveRequests(): Result<List<LeaveRequestItem>> = safeCall {
        api.getLeaveRequests("mine").requests.also { cachedLeaveRequests = it }
    }

    suspend fun createLeaveRequest(req: CreateLeaveRequest): Result<String> = safeCall {
        api.createLeaveRequest(req).message
    }

    suspend fun getOvertimeRequests(): Result<List<OvertimeRequestItem>> = safeCall {
        api.getOvertimeRequests("mine").requests.also { cachedOvertimeRequests = it }
    }

    suspend fun createOvertimeRequest(req: CreateOvertimeRequest): Result<String> = safeCall {
        api.createOvertimeRequest(req).message
    }

    suspend fun getReimbursements(month: String): Result<List<ReimbursementItem>> = safeCall {
        api.getReimbursements(month, "mine").reimbursements.also { reimbursementCache[month] = it }
    }

    suspend fun createReimbursement(req: CreateReimbursementRequest): Result<String> = safeCall {
        api.createReimbursement(req).message
    }

    suspend fun getKasbonRequests(): Result<List<KasbonItem>> = safeCall {
        api.getKasbonRequests().kasbonList.also { cachedKasbonRequests = it }
    }

    suspend fun createKasbonRequest(req: CreateKasbonRequest): Result<String> = safeCall {
        api.createKasbonRequest(req).message
    }

    suspend fun getMyPayslips(): Result<List<PayslipSummaryItem>> = safeCall {
        api.getMyPayslips().payslips.also { cachedPayslips = it }
    }

    suspend fun getPayslipDetail(itemId: String): Result<PayslipDetail> = safeCall {
        api.getPayslipDetail(itemId).payslip
    }

    suspend fun getEmployee(employeeId: String): Result<EmployeeProfile?> = safeCall {
        api.getEmployee(employeeId).employee?.also { cachedProfile = it }
    }

    suspend fun updateContact(employeeId: String, phone: String, address: String): Result<String> = safeCall {
        api.updateContact(employeeId, UpdateContactRequest(phone, address)).message
    }

    suspend fun updateBankDetails(employeeId: String, req: UpdateBankDetailsRequest): Result<String> = safeCall {
        api.updateBankDetails(employeeId, req).message
    }

    suspend fun updateEmployeePhoto(employeeId: String, photoBase64: String): Result<UpdateEmployeePhotoResponse> = safeCall {
        api.updateEmployeePhoto(employeeId, UpdateEmployeePhotoRequest(photoBase64)).also { res ->
            cachedProfile = cachedProfile?.copy(photo_url = res.photo_url)
        }
    }

    suspend fun deleteEmployeePhoto(employeeId: String): Result<String> = safeCall {
        api.deleteEmployeePhoto(employeeId).message.also {
            cachedProfile = cachedProfile?.copy(photo_url = null)
        }
    }

    suspend fun updateCardLinks(
        employeeId: String,
        cardBio: String?,
        cardLinks: List<CardLinkItem>
    ): Result<UpdateCardLinksResponse> = safeCall {
        api.updateCardLinks(employeeId, UpdateCardLinksRequest(cardBio, cardLinks)).also { res ->
            cachedProfile = cachedProfile?.copy(card_bio = res.card_bio, card_links = res.card_links)
        }
    }

    // Announcements
    var cachedAnnouncements: List<AnnouncementItem>? = null
        private set

    suspend fun getAnnouncements(): Result<List<AnnouncementItem>> = safeCall {
        api.getAnnouncements().announcements.also { cachedAnnouncements = it }
    }

    suspend fun acknowledgeAnnouncement(id: String): Result<Boolean> = safeCall {
        api.acknowledgeAnnouncement(id).acknowledged
    }

    // Shifts Roster
    suspend fun getShiftRoster(startDate: String, endDate: String): Result<List<RosterItem>> = safeCall {
        api.getShiftRoster(startDate, endDate).roster
    }

    // Manager / Admin / Finance Approvals
    suspend fun getTeamLeaveRequests(): Result<List<LeaveRequestItem>> = safeCall {
        api.getTeamLeaveRequests("team").requests
    }

    suspend fun reviewLeaveRequest(id: String, status: String, note: String? = null): Result<String> = safeCall {
        api.reviewLeaveRequest(id, ReviewRequestBody(status, note)).message
    }

    suspend fun getTeamOvertimeRequests(): Result<List<OvertimeRequestItem>> = safeCall {
        api.getTeamOvertimeRequests("team").requests
    }

    suspend fun reviewOvertimeRequest(id: String, status: String, note: String? = null): Result<String> = safeCall {
        api.reviewOvertimeRequest(id, ReviewRequestBody(status, note)).message
    }

    suspend fun getTeamAttendanceCorrections(): Result<List<AttendanceCorrectionItem>> = safeCall {
        api.getAttendanceCorrections().corrections
    }

    suspend fun reviewAttendanceCorrection(id: String, status: String, note: String? = null): Result<String> = safeCall {
        api.reviewAttendanceCorrection(id, ReviewRequestBody(status, note)).message
    }

    suspend fun getTeamReimbursements(month: String): Result<List<ReimbursementItem>> = safeCall {
        api.getTeamReimbursements(month, "team").reimbursements
    }

    suspend fun reviewReimbursement(id: String, status: String, note: String? = null): Result<String> = safeCall {
        api.reviewReimbursement(id, ReviewRequestBody(status, note)).message
    }

    suspend fun reviewKasbonRequest(id: String, status: String, note: String? = null): Result<String> = safeCall {
        api.reviewKasbonRequest(id, ReviewRequestBody(status, note)).message
    }

    // Tasks (TMS)
    suspend fun getTaskMeta(forceRefresh: Boolean = false): Result<TaskMetaResponse> = safeCall {
        val now = System.currentTimeMillis()
        val cached = cachedTaskMeta
        if (!forceRefresh && cached != null && cached.second > now) {
            return@safeCall cached.first
        }
        api.getTaskMeta().also {
            cachedTaskMeta = it to (now + metaTtlMs)
        }
    }

    suspend fun getTasks(
        tab: String = "inbox",
        priority: String? = null,
        category: String? = null,
        search: String? = null
    ): Result<TasksResponse> = safeCall {
        api.getTasks(
            tab = tab,
            priority = priority?.takeIf { it.isNotBlank() },
            category = category?.takeIf { it.isNotBlank() },
            search = search?.takeIf { it.isNotBlank() }
        )
    }

    suspend fun createTask(body: CreateTaskBody): Result<CreateTaskResponse> = safeCall {
        api.createTask(body)
    }

    suspend fun getTaskDetail(id: String): Result<TaskDetailResponse> = safeCall {
        api.getTaskDetail(id)
    }

    suspend fun takeTaskAction(id: String, status: String, note: String): Result<String> = safeCall {
        api.takeTaskAction(id, TaskActionBody(status, note)).message
    }

    suspend fun handoverTask(id: String, toEmployeeId: String, reason: String): Result<String> = safeCall {
        api.handoverTask(id, TaskHandoverBody(toEmployeeId, reason)).message
    }

    suspend fun rescheduleTask(id: String, newDueAt: String, reason: String): Result<String> = safeCall {
        api.rescheduleTask(id, TaskRescheduleBody(newDueAt, reason)).message
    }

    suspend fun closeTask(id: String, remarks: String): Result<String> = safeCall {
        api.closeTask(id, TaskCloseBody(remarks)).message
    }

    suspend fun approveTask(id: String, decision: String, remarks: String? = null): Result<String> = safeCall {
        api.approveTask(id, TaskApproveBody(decision, remarks)).message
    }

    // Petty Cash & Realization
    suspend fun getMyPettyCash(): Result<List<PettyCashRequestItem>> = safeCall {
        api.getPettyCashRequests("mine").requests
    }

    suspend fun getTeamPettyCash(): Result<List<PettyCashRequestItem>> = safeCall {
        api.getPettyCashRequests("team").requests
    }

    suspend fun createPettyCash(purpose: String, amount: Double): Result<String> = safeCall {
        api.createPettyCashRequest(CreatePettyCashRequest(purpose, amount)).message
    }

    suspend fun getPettyCashDetail(id: String): Result<PettyCashDetailResponse> = safeCall {
        api.getPettyCashDetail(id)
    }

    suspend fun cancelPettyCash(id: String): Result<String> = safeCall {
        api.cancelPettyCash(id).message
    }

    suspend fun approvePettyCash(id: String, disbursedAmount: Double? = null): Result<String> = safeCall {
        api.approvePettyCash(id, ApprovePettyCashBody(disbursedAmount)).message
    }

    suspend fun rejectPettyCash(id: String, note: String): Result<String> = safeCall {
        api.rejectPettyCash(id, ReviewRequestBody("rejected", note)).message
    }

    suspend fun addPettyCashExpense(id: String, req: AddPettyCashExpenseRequest): Result<String> = safeCall {
        api.addPettyCashExpense(id, req).message
    }

    suspend fun deletePettyCashExpense(id: String, expenseId: String): Result<String> = safeCall {
        api.deletePettyCashExpense(id, expenseId).message
    }

    suspend fun uploadPettyCashReceipt(
        id: String,
        expenseId: String,
        req: UploadPettyCashReceiptRequest
    ): Result<String> = safeCall {
        api.uploadPettyCashReceipt(id, expenseId, req).message
    }

    suspend fun deletePettyCashReceipt(id: String, expenseId: String, receiptId: String): Result<String> = safeCall {
        api.deletePettyCashReceipt(id, expenseId, receiptId).message
    }

    suspend fun submitPettyCashReport(id: String): Result<String> = safeCall {
        api.submitPettyCashReport(id).message
    }

    suspend fun approvePettyCashReport(id: String): Result<String> = safeCall {
        api.approvePettyCashReport(id).message
    }

    suspend fun rejectPettyCashReport(id: String, note: String): Result<String> = safeCall {
        api.rejectPettyCashReport(id, ReviewRequestBody("report_rejected", note)).message
    }

    // My Assets & Signing Documents
    suspend fun getMyAssets(): Result<List<AssignedAssetItem>> = safeCall {
        api.getMyAssets().assets
    }

    suspend fun getMySigningRequests(): Result<List<SigningRequestItem>> = safeCall {
        api.getSigningRequests().signingRequests
    }

    // In-memory module caches for instant, flicker-free tab transitions
    var cachedTravel: List<TravelRequestItem> = emptyList()
        private set
    var cachedTickets: List<TicketItem> = emptyList()
        private set
    var cachedSurveys: List<SurveyItem> = emptyList()
        private set
    var cachedFeed: List<FeedPostItem> = emptyList()
        private set
    var cachedDirectory: List<DirectoryEmployeeItem> = emptyList()
        private set

    // Business Travel (SPPD)
    suspend fun getTravelRequests(): Result<List<TravelRequestItem>> = safeCall {
        api.getTravelRequests().requests.also { cachedTravel = it }
    }

    suspend fun createTravelRequest(body: CreateTravelBody): Result<String> = safeCall {
        api.createTravelRequest(body).message
    }

    suspend fun getTravelExpenses(id: String): Result<List<TravelExpenseItem>> = safeCall {
        api.getTravelExpenses(id).expenses
    }

    suspend fun addTravelExpense(id: String, body: AddTravelExpenseBody): Result<String> = safeCall {
        api.addTravelExpense(id, body).message
    }

    // Helpdesk & Tickets
    suspend fun getTickets(): Result<List<TicketItem>> = safeCall {
        api.getTickets().tickets.also { cachedTickets = it }
    }

    suspend fun createTicket(body: CreateTicketBody): Result<String> = safeCall {
        api.createTicket(body).message
    }

    suspend fun getTicketDetail(id: String): Result<TicketDetailResponse> = safeCall {
        api.getTicketDetail(id)
    }

    suspend fun replyTicket(id: String, message: String): Result<String> = safeCall {
        api.replyTicket(id, TicketReplyBody(message)).message
    }

    // Surveys & Polls
    suspend fun getSurveys(): Result<List<SurveyItem>> = safeCall {
        api.getSurveys().surveys.also { cachedSurveys = it }
    }

    suspend fun respondSurvey(id: String, body: SurveyRespondBody): Result<String> = safeCall {
        api.respondSurvey(id, body).message
    }

    // Social Feed & Kudos
    suspend fun getFeed(): Result<List<FeedPostItem>> = safeCall {
        api.getFeed().posts.also { cachedFeed = it }
    }

    suspend fun createFeedPost(body: CreateFeedPostBody): Result<String> = safeCall {
        api.createFeedPost(body).message
    }

    suspend fun reactFeedPost(id: String, reaction: String = "like"): Result<FeedReactResponse> = safeCall {
        api.reactFeedPost(id, FeedReactBody(reaction)).also { res ->
            cachedFeed = cachedFeed.map { post ->
                if (post.id == id) {
                    post.copy(
                        my_reaction = res.my_reaction,
                        total_reactions = res.total_reactions,
                        like_count = res.reaction_counts["like"] ?: res.total_reactions,
                        reaction_counts = res.reaction_counts,
                        reactors = res.reactors
                    )
                } else {
                    post
                }
            }
        }
    }

    // Employee Directory
    suspend fun getDirectory(forceRefresh: Boolean = false): Result<List<DirectoryEmployeeItem>> = safeCall {
        val now = System.currentTimeMillis()
        val cached = cachedDirectoryMeta
        if (!forceRefresh && cached != null && cached.second > now) {
            return@safeCall cached.first
        }
        api.getDirectory().directory.also {
            cachedDirectory = it
            cachedDirectoryMeta = it to (now + metaTtlMs)
        }
    }

    // Personal HR Records
    suspend fun getBenefitPlans(): Result<List<BenefitPlanItem>> = safeCall {
        api.getBenefitPlans().plans
    }

    suspend fun getBenefitBalances(): Result<List<BenefitBalanceItem>> = safeCall {
        api.getBenefitBalances().balances
    }

    suspend fun addFeedComment(id: String, content: String): Result<String> = safeCall {
        api.addFeedComment(id, FeedCommentBody(content)).message
    }

    suspend fun deleteFeedPost(id: String): Result<String> = safeCall {
        api.deleteFeedPost(id).message
    }

    suspend fun getTrainings(): Result<List<TrainingItem>> = safeCall {
        api.getTrainings().trainings
    }

    suspend fun getDisciplinary(): Result<List<DisciplinaryItem>> = safeCall {
        api.getDisciplinary().warnings
    }

    // Timesheets
    suspend fun getTimesheetProjects(): Result<List<TimesheetProjectItem>> = safeCall {
        api.getTimesheetProjects().projects
    }

    suspend fun getTimesheetEntries(): Result<List<TimesheetEntryItem>> = safeCall {
        api.getTimesheetEntries().entries
    }

    suspend fun createTimesheetEntry(body: CreateTimesheetEntryBody): Result<String> = safeCall {
        api.createTimesheetEntry(body).message
    }

    suspend fun deleteTimesheetEntry(id: String): Result<String> = safeCall {
        api.deleteTimesheetEntry(id).message
    }

    // Tax Slips (1721-A1)
    suspend fun getTaxSlips(year: Int): Result<List<TaxSlip1721Item>> = safeCall {
        api.getTaxSlips(year).slips
    }

    // Certifications
    suspend fun getCertifications(): Result<List<CertificationItem>> = safeCall {
        api.getCertifications().certifications
    }

    suspend fun createCertification(body: CreateCertificationBody): Result<String> = safeCall {
        api.createCertification(body).message
    }

    suspend fun deleteCertification(id: String): Result<String> = safeCall {
        api.deleteCertification(id).message
    }

    // Performance & KPI
    suspend fun getPerformance(): Result<PerformanceResponse> = safeCall {
        api.getPerformance()
    }

    suspend fun createPerformanceGoal(body: CreatePerformanceGoalBody): Result<String> = safeCall {
        api.createPerformanceGoal(body).message
    }

    suspend fun deletePerformanceGoal(id: String): Result<String> = safeCall {
        api.deletePerformanceGoal(id).message
    }

    // Client Visits
    suspend fun getClientVisits(): Result<List<ClientVisitItem>> = safeCall {
        api.getClientVisits().visits
    }

    suspend fun checkInClientVisit(body: ClientVisitCheckInBody): Result<String> = safeCall {
        api.checkInClientVisit(body).message
    }

    suspend fun checkOutClientVisit(id: String): Result<String> = safeCall {
        api.checkOutClientVisit(id).message
    }

    // Holidays & Calendar Token
    suspend fun getHolidays(year: Int): Result<List<HolidayItem>> = safeCall {
        api.getHolidays(year).holidays
    }

    suspend fun getCalendarToken(): Result<CalendarTokenResponse> = safeCall {
        api.getCalendarToken()
    }
}
