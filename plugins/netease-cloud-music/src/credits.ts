// Ported from the test branch's metadata-matcher: maps NetEase lyric credit lines to TTML metadata keys.
const rawRules = [
	'"版权" > Copyright',
	'"贝斯" > Bass',
	'"编曲" > Arrangement',
	'"策划" > Planner',
	'"出品*" > Presenter',
	'"出品人" > Publisher',
	'"大提琴" > Cello',
	'"第二小提琴" > Second Violin',
	'"第一小提琴" > First Violin',
	'"发行*" > Distribution',
	'"钢琴*" > Piano',
	'"工作室" > Studio',
	'"鼓" > Drums',
	'"弦乐录音师" > String Recorder',
	'"弦乐录音室" > String Recording Studio ',
	'"项目统筹" > Project Coordinator',
	'"宣传*" > Publicity',
	'"艺术指导" > Art Director',
	'"音乐项目总监" > Project Executive',
	'"音乐制作" > Music Production',
	'"营销*" > Marketing',
	'"制作*" > Production',
	'"制作公司" > Produce Company',
	'"制作人" > Producer',
	'"制作统筹" > Executive Producer',
	'"中提琴" > Viola',
	'"总策划" > Chief Planner',
	'"总监制" Chief Executive Producer',
	'"AdditionalVocalby" > Additional Vocal',
	'"ArrangedBy" > Arranged',
	'"Arrangement" > Arrangement',
	'"Arranger" > Arranger',
	'"ArtDirector" > Art Director',
	'"BackgroundVocalsby" > Background Vocals',
	'"BackingVocal*" > Backing Vocal',
	'"BackingVocalArrangement" > Backing Vocal Arrangement',
	'"BackingVocalsDesign" > Backing Vocals Design',
	'"Bass" > Bass',
	'"Cello" > Cello',
	'"ChiefProducer" > Chief Producer',
	'"ChrefPlanner" > Chref Planner',
	'"Co-producedby" > Co-produced',
	'"Co-Producer" > Co-produced',
	'"Co-production" > Co-produced',
	'"Composedby" > Composer',
	'"Composer" > Composer',
	'"Copywriting" > Copywriting',
	'"CoverDesign" > Cover Design',
	'"Design" > Design',
	'"Distributedby" > Distribution',
	'"Distribution" > Distribution',
	'"Drums" > Drums',
	'"ExecutiveProducer" > Executive Producer',
	'"FirstViolin" > First Violin',
	'"Guitar" > Guitar',
	'"Guitars" > Guitar',
	'"Lyricist" > songwriter',
	'"Lyrics" > songwriter',
	'"Lyricsby" > songwriter',
	'"MarketingPromotion" > Marketing Promotion',
	'"MarketingStrategy" > Marketing Strategy',
	'"Masteredby" > Mastered',
	'"MasteringEngineer" > Mastering Engineer',
	'"MixingEngineer" > Mixing Engineer',
	'"MusicandLyricsProvidedby" > songwriter',
	'"MusicProduction" > Production',
	'"OP" > OP',
	'"Planner" > Planner',
	'"Plannerandcoordinator" > Planner',
	'"Presentedby" > Presenter',
	'"Presenter" > Presenter',
	'"ProduceCompany" > Produce Company',
	'"Producedby" > Producer',
	'"Producer" > Producer',
	'"ProductionCompany" > Produce Company',
	'"ProductionTeam" > Production Team',
	'"PromotionPlanning" > Promotion Planning',
	'"PromotionStrategy" > Promotion Strategy',
	'"Propaganda" > Propaganda',
	'"Publishedby" > Publisher',
	'"Publisher" > Publisher',
	'"RecordProducer" > Record Producer',
	'"Recordedat" > Recording Studio',
	'"RecordingEngineer" > Recording Engineer',
	'"RecordingStudio" > RecordingStudio',
	'"Release" > Release',
	'"Releasedby" > Release',
	'"RepertoireOwner" > Repertoire Owner',
	'"SecondViolin" > Second Violin',
	'"SongsTitle" > musicName',
	'"SP" > Supervised Production',
	'"Strings" > Strings',
	'"StringsArrangement" > Strings Arrangement',
	'"Supervisedproduction" > Supervised Production',
	'"Viola" > Viola',
	'"VocalEngineer" > Vocal Engineer',
	'"VocalProducer" > Vocal Producer',
	'"Vocalsby" > artists',
	'"VocalsProducedby" > artists',
	'"Writtenby" > songwriter',
];

const rules = rawRules.flatMap((line) => {
	const match =
		line.match(/"([^"]+)"\s*>\s*(.+)$/) ?? line.match(/"([^"]+)"\s+(.+)$/);
	const pattern = match?.[1]?.trim();
	const key = match?.[2]?.trim();
	if (!pattern || !key) return [];
	return [
		{
			key,
			wildcard: pattern.includes("*"),
			pattern,
			regex: new RegExp(
				pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\*/g, ".*"),
				"i",
			),
		},
	];
});

const songwriterLabels = new Set(["作词", "作曲", "编曲"]);

const findKey = (label: string): string | null => {
	if (songwriterLabels.has(label)) return "songwriter";
	const lower = label.toLowerCase();
	return (
		rules.find((rule) => !rule.wildcard && rule.pattern.toLowerCase() === lower)
			?.key ??
		rules.find((rule) => rule.wildcard && rule.regex.test(label))?.key ??
		null
	);
};

/** Credit lines are JSON (`{"t":0,"c":[{"tx":"作词: "},{"tx":"A"}]}`) in NetEase `lrc.lyric`. */
export function extractLyricCredits(lyric: string): Record<string, string[]> {
	const result: Record<string, string[]> = {};
	for (const line of lyric.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed.startsWith("{")) continue;
		let text: string;
		try {
			const parsed = JSON.parse(trimmed) as { c?: { tx?: unknown }[] };
			if (!Array.isArray(parsed.c)) continue;
			text = parsed.c
				.map((item) => (typeof item?.tx === "string" ? item.tx : ""))
				.join("")
				.trim();
		} catch {
			continue;
		}
		const index = [text.indexOf(":"), text.indexOf("：")]
			.filter((i) => i >= 0)
			.sort((a, b) => a - b)[0];
		if (index === undefined) continue;
		const label = text.slice(0, index).trim();
		const value = text.slice(index + 1).trim();
		const key = label && value ? findKey(label) : null;
		if (key) (result[key] ??= []).push(value);
	}
	return result;
}
