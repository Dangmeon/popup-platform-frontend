const pad = value => String(value).padStart(2, '0')

export function serverDate(value) {
  if (typeof value === 'string') return value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
  if (!Array.isArray(value)) return ''
  const [year, month, day] = value
  if (![year, month, day].every(Number.isInteger) || month < 1 || month > 12 || day < 1 || day > 31) return ''
  return `${year}-${pad(month)}-${pad(day)}`
}

export function serverTime(value) {
  if (typeof value === 'string') return value.match(/^\d{2}:\d{2}/)?.[0] ?? ''
  if (!Array.isArray(value)) return ''
  const [hour, minute] = value
  if (![hour, minute].every(Number.isInteger) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return ''
  return `${pad(hour)}:${pad(minute)}`
}

export function serverDateTimeFields(value) {
  const date = serverDate(value)
  const time = serverTime(Array.isArray(value) ? value.slice(3) : typeof value === 'string' ? value.slice(11) : null)
  return { date, time }
}
