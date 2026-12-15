/** The two small pieces Level Bars takes from EVA's Progress component, so we need not install its SDK. */
export type EvaGaugeTone = "mint" | "amber" | "red" | "grey";
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
