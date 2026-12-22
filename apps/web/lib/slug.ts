/** "Ilam orthodox black tea, 250 g" -> "ilam-orthodox-black-tea-250-g" */
export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, ' ').trim().replace(/[\s_-]+/g, '-').slice(0, 70).replace(/-$/, '');

export const itemPath = (i: { id: number; name: string }) => `/item/${i.id}-${slugify(i.name)}`;
export const storePath = (s: { id: number; name: string }) => `/store/${s.id}`;
