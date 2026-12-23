// A field whose text is taken as it is typed, while its value can also be set from outside (another view opened).

/** What is typed, and the value in use since: `over`, the one it was typed over, or gave. */
export interface Draft<T> { text: string; over: T }
/** The text the field shows: what is typed while its value is still the one in use, else the value in use. */
export const draftText = <T extends string | number | null>(d: Draft<T>, value: T): string => (d.over === value ? d.text : value == null ? '' : String(value))
