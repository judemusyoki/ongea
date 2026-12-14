/** The first letter of a name, in capitals, for the round badge that stands for a person. */
export const getInitial = (name: string): string => {
  return name.trim().charAt(0).toUpperCase()
}
