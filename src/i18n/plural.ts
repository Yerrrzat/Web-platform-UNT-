/** Endings of words after a number. Kazakh needs none of this: the word stays the same after any number. */

const ruRules = new Intl.PluralRules("ru");

/** 1 вопрос, 2 вопроса, 5 вопросов */
export function ruPlural(n: number, one: string, few: string, many: string) {
  const form = ruRules.select(n);
  return form === "one" ? one : form === "few" ? few : many;
}

/** 1 question, 2 questions */
export function enPlural(n: number, one: string, many = `${one}s`) {
  return n === 1 ? one : many;
}
