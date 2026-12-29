export interface PingGroup {
  title: string;
  members: { name: string; shortName: string }[];
  collapsed: boolean;
}

/** 每行一組「標題：監測名稱=簡稱、監測名稱=簡稱」；簡稱可省略，行首加上 - 代表預設縮小 */
export const parsePingGroups = (text: string): PingGroup[] =>
  text.split(/\r?\n/).flatMap((line) => {
    const [, mark, title, members] =
      line.match(/^\s*(-?)\s*([^:：]+)[:：](.+)$/) || [];
    if (!members) return [];
    return {
      title: title.trim(),
      members: members
        .split(/[,，、]/)
        .map((member) => member.split("=").map((part) => part.trim()))
        .filter(([name]) => name)
        .map(([name, shortName]) => ({ name, shortName: shortName || name })),
      collapsed: mark === "-",
    };
  });

/** 依分組設定的順序排列；未列出的排在最後，並維持原本的先後 */
export const sortByPingGroups = <T extends { name: string }>(
  lines: T[],
  groups: PingGroup[]
) => {
  const names = groups.flatMap(({ members }) => members.map(({ name }) => name));
  const rank = ({ name }: T) => (names.includes(name) ? names.indexOf(name) : names.length);
  return [...lines].sort((a, b) => rank(a) - rank(b));
};
