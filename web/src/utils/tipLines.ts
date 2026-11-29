export interface TipSegment {
  text: string;
  bold: boolean;
}

export type TipLine = TipSegment[];

const LINE_BREAK = /<br\s*\/?>/i;
const BOLD = /(<b>[\s\S]*?<\/b>)/i;
const ANY_TAG = /<[^>]*>/g;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };

const decode = (text: string) => text.replace(/&(amp|lt|gt|quot|#39);/g, (_, name: string) => ENTITIES[name]);
const plain = (html: string) => decode(html.replace(ANY_TAG, ""));

/** Turns a tooltip HTML string (`<br/>` and `<b>` only) into lines of text segments, without ever rendering HTML. */
export function tipLines(html: string): TipLine[] {
  return html.split(LINE_BREAK).map((line) =>
    line
      .split(BOLD)
      .map((part) => ({ text: plain(part), bold: BOLD.test(part) }))
      .filter((segment) => segment.text !== ""),
  );
}
