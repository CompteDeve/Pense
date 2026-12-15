export type Messages = Record<string, string>;
export type Vars = Record<string, string | number>;
export type TFunction = (key: string, vars?: Vars) => string;

/**
 * Le texte français sert de clé : en français on affiche la clé telle quelle,
 * dans les autres langues on prend la traduction (ou la clé si elle manque).
 * Les variables s'écrivent {nom}.
 */
export function makeT(messages: Messages): TFunction {
  return (key, vars) => {
    let s = messages[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

/** Marque un message (ex. message d'erreur zod) à traduire plus tard ; ne change rien. */
export function msg(s: string) {
  return s;
}
