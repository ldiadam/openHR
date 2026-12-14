-- Persist HR review draft (employment details + customized offer letter) per onboarding invite
ALTER TABLE onboarding_invites ADD COLUMN review_draft_json TEXT;
