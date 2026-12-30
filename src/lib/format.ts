const dateTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  dateStyle: "medium",
  timeStyle: "short",
})
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })

/** Dates are stored in UTC and shown in Chicago time. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
export const formatNumber = (value: number) => number.format(value)
