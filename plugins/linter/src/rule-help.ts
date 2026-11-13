import type { RuleId } from "./rules";

export const ruleHelp: Record<RuleId, { description: string; note: string }> = {
  punctuation: { description: "行尾不应以逗号或句号结束。", note: "检查中英文逗号和句号，保留行内标点。" },
  capitalization: { description: "每行应以大写字母开头。", note: "跳过开头引号等标点；中文、日文不要求大写。" },
  hyphen: { description: "行尾连字符应使用破折号（—）。", note: "只检查行尾连字符，不修改单词内部的连字符。" },
  apostrophe: { description: "英语缩写应包含撇号。", note: "仅匹配常见缩写；its、were 等本身成立的词不会据此判断。" },
  radical: { description: "标记看似汉字、实际为部首的字符。", note: "部首字符在不同字体中可能显示异常，应替换为对应的普通汉字。" },
  spelling: { description: "检查英语词典中不存在的单词。", note: "使用离线美式英语词典。专有名词、其他语言和歌词口语可能产生误报。" },
  harmony: { description: "和声应作为单独的背景行。", note: "检测中英文成对圆括号；普通括号内容也可能触发，请按实际歌词判断。" },
  credits: { description: "正文不应包含作词、作曲等署名信息。", note: "匹配常见中文制作人员字段及 Lyrics by、Music: 等英文署名。" },
  multiple: { description: "一个 word 对象应只包含一个文字或单词。", note: "每个词块表示一个 word 对象。日文小写假名、促音、组合浊音和长音符不单独计数，例如「きゃ」「あっ」可保留在一个 word 中。" },
};

export type ExampleToken = string | { highlight: string };
const mark = (highlight: string): ExampleToken => ({ highlight });
export const ruleExamples: Record<RuleId, { before: ExampleToken[][]; after: ExampleToken[][] }> = {
  punctuation: {
    before: [["Hello,", mark("world.")], ["你", "好", mark("。")]],
    after: [["Hello,", mark("world")], ["你", mark("好")]],
  },
  capitalization: {
    before: [[mark("if"), "you", "want", "it,", "take", "it"], [mark("tried"), "to", "hide", "it,", "fake", "it"]],
    after: [[mark("If"), "you", "want", "it,", "take", "it"], [mark("Tried"), "to", "hide", "it,", "fake", "it"]],
  },
  hyphen: { before: [["Stay", "with", mark("me-")]], after: [["Stay", "with", mark("me—")]] },
  apostrophe: { before: [["I", mark("dont"), "know"]], after: [["I", mark("don't"), "know"]] },
  radical: { before: [[mark("⼈"), "（U+2F08，康熙部首）"]], after: [[mark("人"), "（U+4EBA，普通汉字）"]] },
  spelling: { before: [[mark("helllo"), "world"]], after: [[mark("hello"), "world"]] },
  harmony: {
    before: [["这是一句歌词", mark("（这是和声）")]],
    after: [["主行：", "这是一句歌词"], [mark("背景行："), mark("这是和声")]],
  },
  credits: { before: [[mark("作词：某某")]], after: [[mark("元数据"), mark("作词：某某")]] },
  multiple: {
    before: [[mark("你好")], [mark("hello world")]],
    after: [[mark("你"), mark("好")], [mark("hello"), mark("world")]],
  },
};
