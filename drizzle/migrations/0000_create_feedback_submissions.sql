CREATE TABLE public.feedback_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (char_length(comment) BETWEEN 1 AND 1000),
  name text CHECK (char_length(name) <= 100),
  email text CHECK (char_length(email) <= 255),
  page text CHECK (char_length(page) <= 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_submissions_created_at_idx ON public.feedback_submissions (created_at DESC);
GRANT ALL ON public.feedback_submissions TO service_role;
ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;