export function countForms(one: string, other = one) {
  return { one, other };
}

export function countLabel(value: number | undefined, forms: ReturnType<typeof countForms>) {
  return value === 1 ? forms.one : forms.other;
}

export function formatAcademicCount(value: number, forms: ReturnType<typeof countForms>) {
  const unit = countLabel(value, forms);
  const english = /^[A-Za-z]/.test(unit);
  return `${value.toLocaleString(english ? "en-US" : "ko-KR")}${english ? " " : ""}${unit}`;
}
