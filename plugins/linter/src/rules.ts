export type Severity = "off" | "warning" | "error";
export const rules = {
  punctuation: { label: "行尾逗号或句号", severity: "warning" },
  capitalization: { label: "行首大写", severity: "warning" },
  hyphen: { label: "行尾连字符", severity: "warning" },
  apostrophe: { label: "缩写缺少撇号", severity: "warning" },
  radical: { label: "部首字符", severity: "error" },
  spelling: { label: "英语拼写检查", severity: "warning" },
  harmony: { label: "内联和声", severity: "error" },
  credits: { label: "无关文本", severity: "error" },
  multiple: { label: "一词多字", severity: "warning" },
} as const;
export type RuleId = keyof typeof rules;
export type Settings = Record<RuleId, Severity>;
export type Issue = { rule: RuleId; severity: Exclude<Severity, "off">; message: string };

export function readSettings(value: unknown): Settings {
  const source = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(Object.entries(rules).map(([key, rule]) => {
    const level = source[key];
    return [key, level === "off" || level === "warning" || level === "error" ? level : rule.severity];
  })) as Settings;
}

// Ambiguous real words (its, were, well, ill, shell) need context and are excluded.
const contractions: Record<string, string> = {
  dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", couldnt: "couldn't",
  wont: "won't", wouldnt: "wouldn't", shouldnt: "shouldn't", isnt: "isn't", arent: "aren't",
  wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't", hadnt: "hadn't",
  mustnt: "mustn't", neednt: "needn't", shant: "shan't", aint: "ain't", im: "I'm",
  youre: "you're", theyre: "they're", ive: "I've", youve: "you've", weve: "we've",
  theyve: "they've", youll: "you'll", theyll: "they'll", thats: "that's", whats: "what's",
  whos: "who's", wheres: "where's", theres: "there's", lets: "let's", yall: "y'all",
};
const latinWords = /\p{Script=Latin}[\p{Script=Latin}\p{M}]*(?:['’\-‐‑][\p{Script=Latin}\p{M}]+)*/gu;
const smallKana = /[ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰ-ㇿ\u{1B130}\u{1B132}\u{1B150}-\u{1B152}\u{1B155}\u{1B164}-\u{1B167}ー]/u;

export function lintLine(text: string, settings: Settings): Issue[] {
  const issues: Issue[] = [];
  const add = (rule: RuleId, message: string) => {
    const severity = settings[rule];
    if (severity !== "off") issues.push({ rule, severity, message });
  };
  const trimmed = text.trim();
  if (/[,，.。．][”’"'」』）)\]]*$/u.test(trimmed))
    add("punctuation", "歌词行结尾有逗号或句号，请检查是否需要移除。");
  const first = [...trimmed.replace(/^[\s\p{P}\p{S}]+/u, "")][0];
  if (first && /\p{Ll}/u.test(first)) add("capitalization", "歌词行首字母应大写。");
  if (/[-‐‑][”’"'」』）)\]]*$/u.test(trimmed))
    add("hyphen", "行尾连字符应替换为破折号（—）。");
  if (/（[^（）]+）|\([^()]+\)/u.test(trimmed))
    add("harmony", "行内含成对括号，可能是内联和声，请拆分为和声行。");
  if (/^(?:[\[【(（]\s*)?(?:(?:作[词詞曲]|[词詞]曲|[词詞]|曲|编曲|編曲|编词|編詞|作詞者|作曲者|演唱|歌手|原唱|制作人|製作人|制作|製作|监制|監製|混音|录音|錄音|母带|母帶|出品|发行|發行|版权|版權|策划|策劃|和声|和聲|配唱|吉他|贝斯|貝斯|钢琴|鋼琴)\s*[:：]|(?:lyrics?|words?|music|composed|written|arranged|produced|mixed|mastered|vocals?)\s*(?:by\b|[:：]))/iu.test(trimmed))
    add("credits", "正文疑似包含作词、作曲或制作人员信息，请移至元数据。");
  return issues;
}

export function lintWord(text: string, settings: Settings, correct: (word: string) => boolean): Issue[] {
  const issues: Issue[] = [];
  const add = (rule: RuleId, message: string) => {
    const severity = settings[rule];
    if (severity !== "off") issues.push({ rule, severity, message });
  };
  if (/[\u2E80-\u2EFF\u2F00-\u2FDF]/u.test(text))
    add("radical", "含 CJK 部首字符，它们不是普通汉字，换字体后可能显示异常。");
  const normalized = text.normalize("NFKC");
  const words = normalized.match(latinWords) ?? [];
  for (const word of words) {
    const key = word.toLowerCase();
    const suggestion = Object.hasOwn(contractions, key) ? contractions[key] : undefined;
    if (suggestion) add("apostrophe", `“${word}”可能缺少撇号，建议“${suggestion}”。`);
    if (settings.spelling !== "off" && !correct(word.replaceAll("’", "'")))
      add("spelling", `英语词典中不存在“${word}”，请检查拼写（也可能是专有名词或其他语言）。`);
  }
  const cjkCount = [...normalized].filter(char =>
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(char) &&
    !smallKana.test(char) && !/\p{M}/u.test(char),
  ).length;
  if (cjkCount + words.length > 1)
    add("multiple", "一个 word 对象内包含多个 CJK 文字或拉丁文单词，请检查分词（小写假名、促音及长音符不单独计数）。");
  return issues;
}
