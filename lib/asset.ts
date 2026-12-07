/** Prefix path aset statis sesuai basePath (kosong di dev, /PT-Axioma-Nusantara di build GitHub Pages). */
export const asset = (p: string): string =>
  `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${p}`;
