export const stages = ['Applied', 'Interview', 'Offer', 'Closed']

export function validate(input) {
  if (!input || !stages.includes(input.stage)) return 'Choose a valid stage.'
  for (const field of ['company', 'role', 'action']) {
    if (typeof input[field] !== 'string' || !input[field].trim() || input[field].length > 90)
      return 'Company, role and next action must each contain 1–90 characters.'
  }
  const date = input.date
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)
    return 'Choose a valid date.'
}

