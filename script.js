
const introView = document.querySelector("#introView");
const dashboardGate = document.querySelector("#dashboardGate");
const teacherView = document.querySelector("#teacherView");
const leaderboardView = document.querySelector("#leaderboardView");
const lessonHeader = document.querySelector("#lessonHeader");
const lessonMain = document.querySelector("#lessonMain");
const learnerName = document.querySelector("#learnerName");
const nameError = document.querySelector("#nameError");
const learnerWelcome = document.querySelector("#welcomeLearner");
const dashboardCode = document.querySelector("#dashboardCode");
const codeError = document.querySelector("#codeError");
const dashboardSubmit = document.querySelector("#dashboardForm button[type='submit']");
const leaderboardRows = document.querySelector("#leaderboardRows");
const teacherLearnerRows = document.querySelector("#teacherLearnerRows");
const failedAttemptsKey = "ieltsAlmazTeacherFailedAttempts";
const lockoutUntilKey = "ieltsAlmazTeacherLockoutUntil";
const learnerRecordsKey = "ieltsAlmazLearnerSessions";
let activeRecordId = null;
let sessionStartedAt = 0;
let leaderboardSort = "xp";
let failedAttempts = Number.parseInt(localStorage.getItem(failedAttemptsKey) || "0", 10) || 0;
let lockoutUntil = Number.parseInt(localStorage.getItem(lockoutUntilKey) || "0", 10) || 0;

function updateDashboardLockout() {
	const secondsLeft = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
	const isLocked = secondsLeft > 0;
	dashboardCode.disabled = isLocked;
	dashboardSubmit.disabled = isLocked;

	if (isLocked) {
		const minutes = Math.floor(secondsLeft / 60);
		const seconds = String(secondsLeft % 60).padStart(2, "0");
		codeError.textContent = `Too many incorrect attempts. Try again in ${minutes}:${seconds}.`;
		codeError.hidden = false;
	} else if (lockoutUntil) {
		failedAttempts = 0;
		lockoutUntil = 0;
		localStorage.removeItem(failedAttemptsKey);
		localStorage.removeItem(lockoutUntilKey);
		codeError.hidden = true;
	}
}

updateDashboardLockout();
window.setInterval(updateDashboardLockout, 1000);

function showView(view) {
	introView.hidden = view !== "intro";
	dashboardGate.hidden = view !== "gate";
	teacherView.hidden = view !== "teacher";
	leaderboardView.hidden = view !== "leaderboard";
	lessonHeader.hidden = view !== "lesson";
	lessonMain.hidden = view !== "lesson";
	window.scrollTo({ top: 0 });
}

document.querySelector("#lessonForm").addEventListener("submit", (event) => {
	event.preventDefault();
	const name = learnerName.value.trim().normalize("NFC");
	const isValidName = /^[\p{L}\p{M}]+(?:['\u2019\u2018-][\p{L}\p{M}]+)*$/u.test(name);
	const letterCount = Array.from(name).filter((character) => /\p{L}/u.test(character)).length;
	if (!isValidName || letterCount < 8) {
		nameError.hidden = false;
		learnerName.setAttribute("aria-invalid", "true");
		learnerName.focus();
		return;
	}
	nameError.hidden = true;
	learnerName.removeAttribute("aria-invalid");
	learnerWelcome.textContent = name;
	learnerWelcome.hidden = false;
	startLearnerSession(name);
	progress.completed.article = true;
	showView("lesson");
	selectTab("article");
	updateStats();
});

learnerName.addEventListener("input", () => {
	nameError.hidden = true;
	learnerName.removeAttribute("aria-invalid");
});

document.querySelector("#showDashboard").addEventListener("click", () => {
	dashboardCode.value = "";
	showView("gate");
	updateDashboardLockout();
	if (!dashboardCode.disabled) dashboardCode.focus();
});

document.querySelector("#dashboardForm").addEventListener("submit", (event) => {
	event.preventDefault();
	updateDashboardLockout();
	if (dashboardCode.disabled) return;
	if (dashboardCode.value === "0405") {
		failedAttempts = 0;
		localStorage.removeItem(failedAttemptsKey);
		localStorage.removeItem(lockoutUntilKey);
		lockoutUntil = 0;
		codeError.hidden = true;
		renderTeacherLearners();
		showView("teacher");
		return;
	}
	failedAttempts += 1;
	localStorage.setItem(failedAttemptsKey, String(failedAttempts));
	codeError.hidden = false;
	dashboardCode.value = "";
	if (failedAttempts >= 3) {
		lockoutUntil = Date.now() + 5 * 60 * 1000;
		localStorage.setItem(lockoutUntilKey, String(lockoutUntil));
		updateDashboardLockout();
	} else {
		const remainingAttempts = 3 - failedAttempts;
		codeError.textContent = `Incorrect code. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} left before a 5-minute lockout.`;
		dashboardCode.focus();
	}
});

dashboardCode.addEventListener("input", () => {
	dashboardCode.value = dashboardCode.value.replace(/\D/g, "").slice(0, 4);
});

document.querySelector("#cancelDashboard").addEventListener("click", () => showView("intro"));
document.querySelector("#dashboardHome").addEventListener("click", () => showView("intro"));
document.querySelector("#dashboardReturn").addEventListener("click", () => showView("intro"));
document.querySelector("#dashboardStartLesson").addEventListener("click", () => {
	progress.completed.article = true;
	showView("lesson");
	selectTab("article");
	updateStats();
});

document.querySelector("#leaderboardToggle").addEventListener("click", () => {
	saveActiveLearnerRecord();
	renderLeaderboard("xp");
	showView("leaderboard");
});

document.querySelector("#leaderboardBack").addEventListener("click", () => {
	saveActiveLearnerRecord();
	showView("lesson");
});

for (const sortButton of document.querySelectorAll("[data-leaderboard-sort]")) {
	sortButton.addEventListener("click", () => renderLeaderboard(sortButton.dataset.leaderboardSort));
}

window.addEventListener("beforeunload", () => saveActiveLearnerRecord());

const terms = document.querySelectorAll(".term");

function closeTerms(except = null) {
	for (const term of terms) {
		if (term !== except) {
			term.classList.remove("is-open");
			term.setAttribute("aria-expanded", "false");
		}
	}
}

for (const term of terms) {
	term.addEventListener("click", () => {
		const willOpen = !term.classList.contains("is-open");
		closeTerms(term);
		term.classList.toggle("is-open", willOpen);
		term.setAttribute("aria-expanded", String(willOpen));
	});
}

document.addEventListener("click", (event) => {
	if (!event.target.closest(".term")) closeTerms();
});

document.addEventListener("keydown", (event) => {
	if (event.key === "Escape") closeTerms();
});

const articlePanel = document.querySelector("#articlePanel");
const activityPanel = document.querySelector("#activityPanel");
const vocabularyTranslations = {
	rival: { uz: "raqib; uzoq vaqt davomida bellashib kelgan kishi", ru: "соперник; давний противник", tr: "rakip; uzun süredir yarıştığı kişi", zh: "对手；长期竞争者" },
	championship: { uz: "chempionat; chempionlik musobaqasi", ru: "чемпионат", tr: "şampiyona", zh: "锦标赛" },
	confidence: { uz: "o‘ziga ishonch; o‘z qobiliyatiga ishonish", ru: "уверенность в себе", tr: "öz güven", zh: "自信" },
	fragile: { uz: "zaif; hissiy jihatdan mo‘rt", ru: "уязвимый; хрупкий", tr: "kırılgan; hassas", zh: "脆弱的" },
	trigger: { uz: "ishga tushirmoq; yuzaga keltirmoq", ru: "запускать; вызывать", tr: "tetiklemek; başlatmak", zh: "触发；引起" },
	intimidator: { uz: "qo‘rqituvchi; boshqalarda qo‘rquv uyg‘otadigan", ru: "тот, кто запугивает", tr: "göz korkutan kişi", zh: "威吓者" },
	aggressive: { uz: "hujumkor; dadil va faol", ru: "агрессивный; наступательный", tr: "atak; saldırgan", zh: "进取的；咄咄逼人的" },
	unsettled: { uz: "bezovta; o‘zini noqulay his qilgan", ru: "встревоженный; неуверенный", tr: "huzursuz; tedirgin", zh: "不安的；心神不定的" },
	flow: { uz: "to‘liq diqqat va mahorat bilan ishlash holati", ru: "состояние потока; полная сосредоточенность", tr: "akış; tam odaklanma hâli", zh: "心流；全神贯注的状态" },
	decisive: { uz: "hal qiluvchi; natijani belgilaydigan", ru: "решающий", tr: "belirleyici", zh: "决定性的" },
	retained: { uz: "saqlab qoldi; qo‘ldan bermadi", ru: "сохранил; удержал", tr: "korudu; elinde tuttu", zh: "保住；保持" },
	performance: { uz: "natija; bajarilgan ish darajasi", ru: "результат; исполнение", tr: "performans; gösterilen başarı", zh: "表现；成绩" },
	mindset: { uz: "fikrlash tarzi; dunyoqarash", ru: "образ мышления; установка", tr: "zihniyet; düşünce biçimi", zh: "思维方式；心态" },
	underperforms: { uz: "imkoniyatidan past natija ko‘rsatmoq", ru: "показывать результат ниже возможностей", tr: "potansiyelinin altında performans göstermek", zh: "表现低于预期" },
	posture: { uz: "tana holati; gavdani tutish usuli", ru: "осанка; положение тела", tr: "duruş; beden pozisyonu", zh: "姿势；体态" },
	hormone: { uz: "gormon; organizmdagi kimyoviy xabarchi", ru: "гормон", tr: "hormon", zh: "激素" },
	behavior: { uz: "xulq-atvor; amalda qilinadigan ishlar", ru: "поведение", tr: "davranış", zh: "行为" },
	beliefs: { uz: "ishonchlar; to‘g‘ri deb qabul qilingan fikrlar", ru: "убеждения; представления", tr: "inançlar; kabuller", zh: "信念；看法" },
	anxiety: { uz: "xavotir; bezovtalik va qo‘rquv hissi", ru: "тревога; беспокойство", tr: "kaygı; endişe", zh: "焦虑；不安" },
	bold: { uz: "dadil; jasorat ko‘rsatadigan", ru: "смелый; решительный", tr: "cesur; atılgan", zh: "大胆的；勇敢的" }
};
const vocabulary = Array.from(terms, (term) => ({
	word: term.textContent.trim(),
	meaning: term.dataset.meaning,
	translations: vocabularyTranslations[term.textContent.trim()] || { uz: term.dataset.meaning }
})).filter(({ word }, index, items) => items.findIndex((item) => item.word === word) === index);

const questionSets = {
	mcq: [
		{ question: "Where were the first 12 games of the 1990 championship played?", options: ["New York", "Lyon", "Moscow"], answer: 0, word: "championship" },
		{ question: "What was the match score after the first 12 games?", options: ["6-6", "8-4 for Kasparov", "7-5 for Karpov"], answer: 0, word: "confidence" },
		{ question: "What approach did Kasparov describe using after a loss?", options: ["Play the moves he would choose if confident", "Avoid making any aggressive moves", "Skip the next game"], answer: 0, word: "trigger" },
		{ question: "In which games did Kasparov win decisive victories in Lyon?", options: ["Games 18 and 20", "Games 13 and 14", "Games 22 and 24"], answer: 0, word: "decisive" },
		{ question: "What happened at the end of the match?", options: ["Kasparov retained his title", "Karpov won every game in Lyon", "The match was abandoned"], answer: 0, word: "retained" },
		{ question: "What can actions do to beliefs, according to the article?", options: ["Actions can help shape beliefs", "Actions have no connection to beliefs", "Actions always remove anxiety"], answer: 0, word: "beliefs" },
		{ question: "What did Beck Tench ask herself?", options: ["What would a healthy person do?", "How can I avoid all challenges?", "What would Kasparov eat?"], answer: 0, word: "mindset" },
		{ question: "What caveat does the article make about bold actions?", options: ["They do not guarantee success", "They always produce a title", "They eliminate all fear"], answer: 0, word: "bold" }
	],
	fillblank: [
		{ question: "Kasparov and Karpov were long-time ______.", answer: "rival" },
		{ question: "They competed in the 1990 World Chess ______.", answer: "championship" },
		{ question: "After the first half, the match was tied and Kasparov had lost ______.", answer: "confidence" },
		{ question: "After a painful loss, he felt dark and ______.", answer: "fragile" },
		{ question: "He hoped confident actions would ______ the feeling of confidence.", answer: "trigger" },
		{ question: "Kasparov was known as an ______ over the chessboard.", answer: "intimidator" },
		{ question: "He made ______ moves to project strength.", answer: "aggressive" },
		{ question: "His confident play could leave an opponent feeling ______.", answer: "unsettled" },
		{ question: "A state of complete focus and involvement can be called ______.", answer: "flow" },
		{ question: "Kasparov's wins in games 18 and 20 were ______ victories.", answer: "decisive" },
		{ question: "Kasparov ______ his world title after the match.", answer: "retained" },
		{ question: "An athlete's ______ can change the course of a match.", answer: "performance" },
		{ question: "The article describes confidence as linked to a person's ______.", answer: "mindset" },
		{ question: "An athlete may ______ when their results are below their ability.", answer: "underperforms" },
		{ question: "The way someone holds their body is their ______.", answer: "posture" },
		{ question: "The research discussed possible changes in ______ levels.", answer: "hormone" },
		{ question: "Body language and ______ can influence how a moment feels.", answer: "behavior" },
		{ question: "Actions can help shape our ______.", answer: "beliefs" },
		{ question: "Fear and self-doubt may be accompanied by ______.", answer: "anxiety" },
		{ question: "Taking ______ steps can help build confidence.", answer: "bold" }
	],
	truefalse: [
		{ question: "The 1990 match consisted of 24 scheduled games.", options: ["True", "False", "Not Given"], answer: 0, word: "championship" },
		{ question: "The first 12 games were played in Lyon.", options: ["True", "False", "Not Given"], answer: 1, word: "rival" },
		{ question: "The score was tied 6-6 after the first 12 games.", options: ["True", "False", "Not Given"], answer: 0, word: "confidence" },
		{ question: "Kasparov won games 16, 18 and 20 in Lyon.", options: ["True", "False", "Not Given"], answer: 0, word: "decisive" },
		{ question: "Kasparov lost only two of the final 12 games.", options: ["True", "False", "Not Given"], answer: 0, word: "retained" },
		{ question: "Beck Tench lost over 100 pounds in one year.", options: ["True", "False", "Not Given"], answer: 2, word: "behavior" },
		{ question: "The article says confident actions guarantee success.", options: ["True", "False", "Not Given"], answer: 1, word: "bold" },
		{ question: "The article notes that later research debated the strength of the posture findings.", options: ["True", "False", "Not Given"], answer: 0, word: "posture" }
	],
	boss: [
		{ question: "Which option best summarizes the article?", options: ["Kasparov rebuilt his confidence through the way he played and acted", "Kasparov won because the match was shortened", "Confidence is unrelated to performance"], answer: 0, word: "confidence" },
		{ question: "Why did Kasparov choose moves he would make if confident?", options: ["He hoped his actions would help create the confident state", "He wanted to copy Karpov's strategy", "He planned to avoid the remaining games"], answer: 0, word: "trigger" },
		{ question: "What can be inferred from Kasparov's comeback?", options: ["Actions can help change how a person feels", "A player must feel confident before taking any action", "A tied score makes victory impossible"], answer: 0, word: "behavior" },
		{ question: "How did an aggressive style affect Kasparov's opponents?", options: ["It could unsettle them and reinforce his own confidence", "It made them leave the tournament", "It guaranteed that every move was correct"], answer: 0, word: "unsettled" },
		{ question: "What does the article say about the link between mindset and performance?", options: ["It works in both directions", "Mindset alone determines every result", "Performance cannot influence beliefs"], answer: 0, word: "mindset" },
		{ question: "What qualification does the article add about Amy Cuddy's research?", options: ["Later research has debated how strong the effects are", "The research proved posture always changes hormones", "The research was about chess openings"], answer: 0, word: "hormone" },
		{ question: "What did Beck Tench's question help her do?", options: ["Guide everyday choices toward a healthy identity", "Avoid making any lifestyle changes", "Prepare for a chess championship"], answer: 0, word: "beliefs" },
		{ question: "What is the article's practical takeaway?", options: ["Choose useful, brave actions even when confidence is low", "Wait until fear disappears before acting", "Expect bold actions to guarantee success"], answer: 0, word: "bold" }
	]
};

for (const mode of ["mcq", "boss"]) {
	for (const item of questionSets[mode]) {
		const correctOption = item.options[item.answer];
		for (let currentIndex = item.options.length - 1; currentIndex > 0; currentIndex -= 1) {
			const randomIndex = Math.floor(Math.random() * (currentIndex + 1));
			[item.options[currentIndex], item.options[randomIndex]] = [item.options[randomIndex], item.options[currentIndex]];
		}
		item.answer = item.options.indexOf(correctOption);
	}
}

const progress = {
	xp: 60,
	streak: 0,
	completed: { article: false, vocab: false, practice: false, assessment: false, boss: false },
	activeTab: "article",
	soundOn: true,
	volume: 0.8,
	flashIndex: 0,
	flashRevealed: false,
	flashSeen: new Set(),
	flashResponses: new Map(),
	flashFinished: false,
	matchedPairs: new Set(),
	matchAttempts: 0,
	matchCorrect: 0,
	selectedWord: null,
	selectedMeaning: null,
	matchFeedback: "",
	technicsRead: false,
	taskResults: {},
	pendingAchievement: null,
	celebratedAchievement: null,
	quiz: Object.fromEntries(Object.keys(questionSets).filter((key) => key !== "fillblank").map((key) => [key, makeQuizState()])),
	fillIndex: 0,
	fillValue: "",
	fillAnswered: false,
	fillFeedback: "",
	fillScore: 0,
	fillCorrectWords: [],
	fillDone: false
};

function makeQuizState() {
	return { index: 0, selected: null, answered: false, feedback: "", score: 0, correctWords: [], done: false };
}

function escapeHtml(value) {
	return String(value).replace(/[&<>"']/g, (character) => ({
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		'"': "&quot;",
		"'": "&#39;"
	})[character]);
}

function updateStats() {
	const completedCount = Object.values(progress.completed).filter(Boolean).length;
	const totalModules = Object.keys(progress.completed).length;
	const completionPercent = totalModules ? Math.round(completedCount / totalModules * 100) : 0;
	document.querySelector("#xpValue").textContent = String(progress.xp);
	document.querySelector("#streakValue").textContent = String(progress.streak);
	document.querySelector("#completedValue").textContent = `${completedCount}/${totalModules}`;
	document.querySelector("#overallValue").textContent = `${completionPercent}%`;
	saveActiveLearnerRecord();
}

function readLearnerRecords() {
	try {
		const records = JSON.parse(localStorage.getItem(learnerRecordsKey) || "[]");
		return Array.isArray(records) ? records : [];
	} catch {
		return [];
	}
}

function currentSessionAccuracy() {
	const results = Object.values(progress.taskResults);
	const total = results.reduce((sum, result) => sum + result.total, 0);
	const score = results.reduce((sum, result) => sum + result.score, 0);
	return total ? Math.round(score / total * 100) : 0;
}

function startLearnerSession(name) {
	activeRecordId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	sessionStartedAt = Date.now();
	saveActiveLearnerRecord(name);
}

function saveActiveLearnerRecord(name = learnerWelcome.textContent.trim()) {
	if (!activeRecordId || !sessionStartedAt) return;
	const records = readLearnerRecords();
	let record = records.find((entry) => entry.id === activeRecordId);
	if (!record) {
		record = { id: activeRecordId, startedAt: sessionStartedAt, durationSeconds: 0 };
		records.unshift(record);
	}
	record.name = name || learnerName.value.trim();
	record.xp = progress.xp;
	record.accuracy = currentSessionAccuracy();
	record.durationSeconds = Math.max(record.durationSeconds || 0, Math.floor((Date.now() - sessionStartedAt) / 1000));
	record.lastSeenAt = Date.now();
	localStorage.setItem(learnerRecordsKey, JSON.stringify(records));
}

function formatSessionTime(seconds) {
	return `${Math.floor(Math.max(0, seconds) / 60)}m`;
}

function formatSessionDate(timestamp) {
	const date = new Date(timestamp);
	return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

function renderLearnerRows(records, showRank) {
	if (!records.length) {
		return `<tr><td class="empty-records" colspan="${showRank ? 6 : 5}">No learner sessions yet.</td></tr>`;
	}
	return records.map((record, index) => {
		const rank = showRank ? `<td>${index === 0 ? "🥇" : `#${index + 1}`}</td>` : "";
		const duration = record.id === activeRecordId
			? Math.max(record.durationSeconds || 0, Math.floor((Date.now() - sessionStartedAt) / 1000))
			: record.durationSeconds || 0;
		return `<tr class="${record.id === activeRecordId ? "is-current" : ""}">${rank}<td>${escapeHtml(record.name)}</td><td>${Number(record.xp) || 0}</td><td>${Number(record.accuracy) || 0}%</td><td>${formatSessionTime(duration)}</td><td>${formatSessionDate(record.startedAt)}</td></tr>`;
	}).join("");
}

function renderLeaderboard(sortBy = leaderboardSort) {
	leaderboardSort = sortBy;
	const records = readLearnerRecords().sort((first, second) => {
		if (sortBy === "accuracy") return (Number(second.accuracy) || 0) - (Number(first.accuracy) || 0) || second.startedAt - first.startedAt;
		if (sortBy === "date") return second.startedAt - first.startedAt;
		return (Number(second.xp) || 0) - (Number(first.xp) || 0) || second.startedAt - first.startedAt;
	});
	const currentIndex = records.findIndex((record) => record.id === activeRecordId);
	document.querySelector("#currentRank").textContent = currentIndex < 0 ? "—" : `#${currentIndex + 1}`;
	document.querySelector("#currentRankName").textContent = currentIndex < 0 ? "No learner session" : records[currentIndex].name;
	leaderboardRows.innerHTML = renderLearnerRows(records, true);
	for (const button of document.querySelectorAll("[data-leaderboard-sort]")) {
		button.setAttribute("aria-pressed", String(button.dataset.leaderboardSort === sortBy));
	}
}

function renderTeacherLearners() {
	const records = readLearnerRecords().sort((first, second) => second.startedAt - first.startedAt);
	document.querySelector("#teacherLearnerCount").textContent = `${records.length} session${records.length === 1 ? "" : "s"}`;
	teacherLearnerRows.innerHTML = renderLearnerRows(records, false);
}

function completeModule(moduleName) {
	if (progress.completed[moduleName]) return;
	progress.completed[moduleName] = true;
	progress.xp += 10;
	updateStats();
}

function recordAnswer(isCorrect) {
	if (isCorrect) {
		progress.streak += 1;
		progress.xp += 5;
	} else {
		progress.streak = 0;
	}
	updateStats();
}

function recordTaskResult(key, score, total, items, itemsLabel = "Words you got right", reviewItems = []) {
	const safeTotal = Math.max(0, total);
	const safeScore = Math.min(safeTotal, Math.max(0, score));
	progress.taskResults[key] = {
		score: safeScore,
		total: safeTotal,
		percentage: safeTotal ? Math.round(safeScore / safeTotal * 100) : 0,
		items: [...new Set(items)],
		itemsLabel,
		reviewItems: [...new Set(reviewItems)]
	};
	progress.pendingAchievement = key;
	saveActiveLearnerRecord();
}

function renderAchievement(key) {
	const result = progress.taskResults[key];
	if (!result || progress.pendingAchievement !== key) return "";
	const level = result.percentage >= 90 ? "Excellent work!" : result.percentage >= 70 ? "Great job!" : result.percentage >= 50 ? "Good progress!" : "Keep practicing!";
	const title = key === "finalboss" ? "Final Boss Defeated!" : "Congratulations!";
	const items = result.items.length
		? result.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
		: "<li>No correct answers yet. Keep practicing!</li>";
	const review = result.reviewItems.length
		? `<div class="achievement-review"><h4>Words to review</h4><ul>${result.reviewItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>`
		: "";
	return `<div class="achievement-overlay"><div class="celebration-confetti" aria-hidden="true">${renderConfetti()}</div><section class="achievement-dialog" role="dialog" aria-modal="true" aria-labelledby="achievementTitle"><div class="achievement-icon" aria-hidden="true">${key === "finalboss" ? "🏆" : "🎉"}</div><h3 id="achievementTitle">${title}</h3><p class="achievement-level">${level}</p><div class="achievement-metrics"><div class="achievement-metric"><strong>${result.percentage}%</strong><span>ACCURACY</span></div><div class="achievement-metric"><strong>${result.score}/${result.total}</strong><span>CORRECT</span></div><div class="achievement-metric"><strong>${progress.xp}</strong><span>TOTAL XP</span></div><div class="achievement-metric"><strong>${progress.streak}</strong><span>STREAK</span></div></div><div class="achievement-results"><h4>${escapeHtml(result.itemsLabel)}</h4><ul class="achievement-items">${items}</ul></div>${review}<button class="activity-action achievement-continue" type="button" data-action="dismiss-achievement" autofocus>Continue →</button></section></div>`;
}

function renderConfetti() {
	const colors = ["#ff5d73", "#ffc857", "#55d6a4", "#61c8ff", "#b89aff"];
	return Array.from({ length: 32 }, (_, index) => {
		const fromLeft = index < 16;
		const distance = 120 + Math.round(Math.random() * 250);
		const horizontal = fromLeft ? distance : -distance;
		const vertical = -(90 + Math.round(Math.random() * 260));
		const rotation = (Math.random() > 0.5 ? 1 : -1) * (240 + Math.round(Math.random() * 600));
		const delay = Math.round(Math.random() * 180);
		const color = colors[index % colors.length];
		return `<span class="confetti-piece ${fromLeft ? "from-left" : "from-right"}" style="--confetti-color:${color};--confetti-x:${horizontal}px;--confetti-y:${vertical}px;--confetti-rotation:${rotation}deg;--confetti-delay:${delay}ms"></span>`;
	}).join("");
}

function selectTab(tabName) {
	progress.activeTab = tabName;
	for (const tab of document.querySelectorAll(".lesson-tab")) {
		const isSelected = tab.dataset.tab === tabName;
		tab.setAttribute("aria-selected", String(isSelected));
		if (isSelected) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
	}
	const showingArticle = tabName === "article";
	articlePanel.hidden = !showingArticle;
	activityPanel.hidden = showingArticle;
	if (!showingArticle) renderActivityPanel();
}

function panelHeading(kicker, title, description) {
	return `<p class="activity-kicker">${escapeHtml(kicker)}</p><h2 class="activity-title">${escapeHtml(title)}</h2><p class="activity-description">${escapeHtml(description)}</p>`;
}

function renderVocabulary() {
	const rows = vocabulary.map(({ word, translations }) => {
		const meanings = [["UZ", translations.uz], ["RU", translations.ru], ["TR", translations.tr], ["中文", translations.zh]]
			.map(([language, meaning]) => `<div class="vocab-translation"><b>${language}</b><span>${escapeHtml(meaning)}</span></div>`).join("");
		return `<div class="vocab-row"><div><strong>${escapeHtml(word)}</strong><div class="vocab-translations">${meanings}</div></div><button type="button" data-action="speak" data-word="${escapeHtml(word)}" aria-label="Play pronunciation of ${escapeHtml(word)}">▶ Listen</button></div>`;
	}).join("");
	return `${panelHeading("Mindset / Vocabulary", "Key Vocabulary", `Review the ${vocabulary.length} highlighted words from the article with Uzbek, Russian, Turkish, and Chinese meanings. Turn on Sound to hear English pronunciation.`)}<div class="vocab-list">${rows}</div><button class="activity-action" type="button" data-action="complete-vocab">Mark vocabulary complete</button>`;
}

function renderFlashcards() {
	if (progress.flashFinished) {
		return `${panelHeading("Practice / 1", "Flashcards", "You reviewed every vocabulary card.")}<p class="activity-progress">Your result is shown below.</p>`;
	}
	const item = vocabulary[progress.flashIndex];
	const response = progress.flashResponses.get(progress.flashIndex);
	const face = progress.flashRevealed
		? `<div class="flashcard-translations"><span><b>UZ</b>${escapeHtml(item.translations.uz)}</span><span><b>RU</b>${escapeHtml(item.translations.ru)}</span><span><b>TR</b>${escapeHtml(item.translations.tr)}</span><span><b>中文</b>${escapeHtml(item.translations.zh)}</span></div>`
		: `<strong>${escapeHtml(item.word)}</strong>`;
	const hint = progress.flashRevealed ? "Meaning" : "Tap to reveal the meaning";
	const choices = progress.flashRevealed
		? `<div class="flashcard-actions"><button class="recall-button recall-learning" type="button" data-action="flash-response" data-known="false" aria-pressed="${response === false}" ${response !== undefined ? "disabled" : ""}>Still learning</button><button class="recall-button recall-known" type="button" data-action="flash-response" data-known="true" aria-pressed="${response === true}" ${response !== undefined ? "disabled" : ""}>I know this</button></div>`
		: "";
	return `${panelHeading("Practice / 1", "Flashcards", "Reveal the translations, then mark whether you know the word.")}<div class="activity-center"><button class="flashcard" type="button" data-action="flip-card" aria-pressed="${progress.flashRevealed}"><small>${hint}</small>${face}</button>${choices}<p class="activity-progress">Card ${progress.flashIndex + 1} of ${vocabulary.length} · ${progress.flashSeen.size} reviewed</p><div class="flashcard-navigation"><button class="activity-action" type="button" data-action="previous-card" ${progress.flashIndex === 0 ? "disabled" : ""}>← Previous</button><button class="activity-action" type="button" data-action="next-card" ${response === undefined ? "disabled" : ""}>${progress.flashIndex === vocabulary.length - 1 ? "Finish cards →" : "Next →"}</button></div></div>`;
}

function renderMatch() {
	const meaningOrder = [...vocabulary.keys()].reverse();
	const words = vocabulary;
	const wordButtons = words.map((item, index) => `<button class="match-choice ${progress.matchedPairs.has(index) ? "is-matched" : ""} ${progress.selectedWord === index ? "is-selected" : ""}" type="button" data-action="match-select" data-side="word" data-pair="${index}" ${progress.matchedPairs.has(index) ? "disabled" : ""}>${escapeHtml(item.word)}</button>`).join("");
	const meaningButtons = meaningOrder.map((index) => {
		const item = words[index];
		const translations = [["UZ", item.meaning], ["RU", item.translations.ru], ["TR", item.translations.tr], ["中文", item.translations.zh]]
			.map(([language, meaning]) => `<span class="match-translation"><b>${language}</b><span>${escapeHtml(meaning)}</span></span>`).join("");
		return `<button class="match-choice ${progress.matchedPairs.has(index) ? "is-matched" : ""} ${progress.selectedMeaning === index ? "is-selected" : ""}" type="button" data-action="match-select" data-side="meaning" data-pair="${index}" ${progress.matchedPairs.has(index) ? "disabled" : ""}><span class="match-translations">${translations}</span></button>`;
	}).join("");
	return `${panelHeading("Mindset / Practice", "Match the Meaning", "Match each highlighted word with its Uzbek, Russian, Turkish, and Chinese translations.")}<div class="match-board"><div class="match-column">${wordButtons}</div><div class="match-column">${meaningButtons}</div></div><p class="answer-feedback" role="status">${escapeHtml(progress.matchFeedback)}</p><p class="activity-progress">${progress.matchedPairs.size} of ${words.length} pairs matched</p>`;
}

function renderQuiz(mode) {
	const state = progress.quiz[mode];
	const questions = questionSets[mode];
	const label = mode === "boss" ? "Final challenge" : mode === "mcq" ? "Assessment / 1" : "Assessment / 3";
	const title = mode === "boss" ? "Final Boss" : mode === "mcq" ? "Multiple Choice" : "True / False / Not Given";
	const description = mode === "boss" ? "Finish the challenge by answering every question." : mode === "truefalse" ? "Decide whether each statement is true, false, or not given in the article." : "Choose the best answer, check it, then continue.";
	if (state.done) {
		return `${panelHeading(label, title, "This round is complete.")}<div class="question-card"><p class="question-text">Score: ${state.score} / ${questions.length}</p><button class="activity-action" type="button" data-action="restart-quiz" data-mode="${mode}">Try again</button></div>`;
	}
	const item = questions[state.index];
	const answerOptions = mode === "truefalse" ? ["True", "False", "Not Given"] : item.options;
	const options = answerOptions.map((option, index) => `<button class="answer-option ${state.selected === index ? "is-selected" : ""}" type="button" data-action="choose-answer" data-mode="${mode}" data-index="${index}" ${state.answered ? "disabled" : ""}>${escapeHtml(option)}</button>`).join("");
	const nextLabel = state.index === questions.length - 1 ? "Finish" : "Next question";
	return `${panelHeading(label, title, description)}<div class="question-card"><p class="activity-progress">Question ${state.index + 1} of ${questions.length}</p><p class="question-text">${escapeHtml(item.question)}</p><div class="answer-options">${options}</div><p class="answer-feedback" role="status">${escapeHtml(state.feedback)}</p><button class="activity-action" type="button" data-action="check-answer" data-mode="${mode}" ${state.selected === null || state.answered ? "disabled" : ""}>Check answer</button>${state.answered ? `<button class="activity-action" type="button" data-action="next-question" data-mode="${mode}">${nextLabel}</button>` : ""}</div>`;
}

function renderFillBlank() {
	if (progress.fillDone) {
		return `${panelHeading("Assessment / 2", "Fill in the Blank", "This exercise is complete.")}<div class="question-card"><p class="question-text">Score: ${progress.fillScore} / ${questionSets.fillblank.length}</p><button class="activity-action" type="button" data-action="restart-fill">Try again</button></div>`;
	}
	const item = questionSets.fillblank[progress.fillIndex];
	const answer = vocabulary.find(({ word }) => word === item.answer);
	const translations = answer
		? [["UZ", answer.translations.uz], ["RU", answer.translations.ru], ["TR", answer.translations.tr], ["中文", answer.translations.zh]]
			.map(([language, meaning]) => `<span><b>${language}</b>${escapeHtml(meaning)}</span>`).join("")
		: "";
	const translationReview = progress.fillAnswered && translations
		? `<div class="fill-translation-review"><strong>${escapeHtml(item.answer)}</strong><div class="flashcard-translations">${translations}</div></div>`
		: "";
	return `${panelHeading("Assessment / 2", "Fill in the Blank", "Type the missing vocabulary word, then check your answer.")}<div class="question-card"><p class="activity-progress">Question ${progress.fillIndex + 1} of ${questionSets.fillblank.length}</p><p class="question-text">${escapeHtml(item.question)}</p><label class="visually-hidden" for="fillAnswer">Missing vocabulary word</label><input id="fillAnswer" class="fill-input" type="text" value="${escapeHtml(progress.fillValue)}" autocomplete="off" ${progress.fillAnswered ? "disabled" : ""}><p class="answer-feedback" role="status">${escapeHtml(progress.fillFeedback)}</p>${translationReview}${progress.fillAnswered ? `<button class="activity-action" type="button" data-action="fill-next">${progress.fillIndex === questionSets.fillblank.length - 1 ? "Finish" : "Next question"}</button>` : `<button class="activity-action" type="button" data-action="fill-check" ${progress.fillValue.trim() ? "" : "disabled"}>Check answer</button>`}</div>`;
}

function renderTechnique() {
	const passes = [
		["Skim the article", "Read the opening and headings first. Notice how the article moves from Kasparov's difficult first half to his confident play in Lyon and the lessons about mindset."],
		["Find the key details", "Scan for the match score, the two cities, the games Kasparov won, and the result of the championship."],
		["Use vocabulary in context", "Use nearby clues to understand terms such as fragile, trigger, unsettled and flow."],
		["Separate claims from evidence", "Distinguish the match results and Waitzkin's account from the article's broader ideas about behavior and confidence."],
		["Check True / False / Not Given", "Choose True when the article supports a statement, False when it contradicts one, and Not Given when the article does not provide the detail."]
	];
	const cards = passes.map(([title, description], index) => `<li class="technique-card"><span class="technique-number">${String(index + 1).padStart(2, "0")}</span><div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p></div></li>`).join("");
	return `${panelHeading("Mindset / Reading", "Reading tips", "Use these strategies to follow the Kasparov article, find key details, and check your understanding.")}<ol class="technique-list">${cards}</ol><button class="activity-action" type="button" data-action="technique-done" ${progress.technicsRead ? "disabled" : ""}>${progress.technicsRead ? "All five tips complete ✓" : "Mark all five tips complete"}</button>`;
}

function renderActivityPanel() {
	const renderers = {
		vocab: renderVocabulary,
		flashcards: renderFlashcards,
		match: renderMatch,
		mcq: () => renderQuiz("mcq"),
		fillblank: renderFillBlank,
		truefalse: () => renderQuiz("truefalse"),
		finalboss: () => renderQuiz("boss"),
		technique: renderTechnique
	};
	const resultKeys = { vocab: "vocab", flashcards: "flashcards", match: "match", mcq: "mcq", fillblank: "fillblank", truefalse: "truefalse", finalboss: "finalboss", technique: "technique" };
	const resultKey = resultKeys[progress.activeTab];
	activityPanel.innerHTML = renderers[progress.activeTab]() + renderAchievement(resultKey);
	if (progress.pendingAchievement && progress.celebratedAchievement !== progress.pendingAchievement) {
		progress.celebratedAchievement = progress.pendingAchievement;
		playVictorySound();
	}
	activityPanel.querySelector('[data-action="dismiss-achievement"]')?.focus();
}

function updateAssessmentProgress() {
	if (progress.quiz.mcq.done && progress.fillDone && progress.quiz.truefalse.done) completeModule("assessment");
}

function updatePracticeProgress() {
	if (progress.flashFinished && progress.matchedPairs.size === vocabulary.length) completeModule("practice");
}

function speakWord(word) {
	if (!progress.soundOn) return;
	if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
		return;
	}
	window.speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(word);
	const voices = window.speechSynthesis.getVoices();
	const isBritishEnglish = (voice) => /^en[-_]gb\b/i.test(voice.lang);
	const soundsMasculine = (voice) => /\b(male|ryan|george|daniel|arthur|oliver|brian|david|james|thomas|alfie|william|guy|andrew|mark|tom)\b/i.test(voice.name);
	const voice = voices.find((item) => isBritishEnglish(item) && soundsMasculine(item))
		|| voices.find(isBritishEnglish)
		|| voices.find((item) => item.lang.toLowerCase().startsWith("en") && soundsMasculine(item))
		|| voices.find((item) => item.lang.toLowerCase().startsWith("en"));
	utterance.lang = voice?.lang || "en-GB";
	utterance.volume = progress.volume;
	utterance.rate = 0.9;
	if (voice) utterance.voice = voice;
	window.speechSynthesis.speak(utterance);
}

let interfaceAudioContext;

function playInterfaceSound() {
	if (!progress.soundOn) return;
	const AudioContextClass = window.AudioContext || window.webkitAudioContext;
	if (!AudioContextClass) return;
	interfaceAudioContext ??= new AudioContextClass();
	if (interfaceAudioContext.state === "suspended") interfaceAudioContext.resume();
	const oscillator = interfaceAudioContext.createOscillator();
	const gain = interfaceAudioContext.createGain();
	const startTime = interfaceAudioContext.currentTime;
	oscillator.type = "sine";
	oscillator.frequency.setValueAtTime(620, startTime);
	gain.gain.setValueAtTime(0.0001, startTime);
	gain.gain.exponentialRampToValueAtTime(Math.max(0.001, progress.volume * 0.055), startTime + 0.01);
	gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);
	oscillator.connect(gain);
	gain.connect(interfaceAudioContext.destination);
	oscillator.start(startTime);
	oscillator.stop(startTime + 0.08);
}

function playVictorySound() {
	if (!progress.soundOn) return;
	const AudioContextClass = window.AudioContext || window.webkitAudioContext;
	if (!AudioContextClass) return;
	interfaceAudioContext ??= new AudioContextClass();
	if (interfaceAudioContext.state === "suspended") interfaceAudioContext.resume();
	const startTime = interfaceAudioContext.currentTime;
	const notes = [[523.25, 0], [659.25, 0.13], [783.99, 0.26], [1046.5, 0.42]];
	for (const [frequency, offset] of notes) {
		const oscillator = interfaceAudioContext.createOscillator();
		const gain = interfaceAudioContext.createGain();
		const noteStart = startTime + offset;
		oscillator.type = "triangle";
		oscillator.frequency.setValueAtTime(frequency, noteStart);
		gain.gain.setValueAtTime(0.0001, noteStart);
		gain.gain.exponentialRampToValueAtTime(Math.max(0.001, progress.volume * 0.12), noteStart + 0.025);
		gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.38);
		oscillator.connect(gain);
		gain.connect(interfaceAudioContext.destination);
		oscillator.start(noteStart);
		oscillator.stop(noteStart + 0.4);
	}
}

function checkQuizAnswer(mode) {
	const state = progress.quiz[mode];
	if (state.selected === null || state.answered) return;
	const item = questionSets[mode][state.index];
	const isCorrect = state.selected === item.answer;
	state.answered = true;
	state.feedback = isCorrect ? "Correct!" : "Not quite. Review the article and try the next one.";
	if (isCorrect) {
		state.score += 1;
		state.correctWords.push(item.word || item.options[item.answer]);
	}
	recordAnswer(isCorrect);
	renderActivityPanel();
}

function nextQuizQuestion(mode) {
	const state = progress.quiz[mode];
	if (!state.answered) return;
	if (state.index === questionSets[mode].length - 1) {
		state.done = true;
		const resultKey = mode === "boss" ? "finalboss" : mode;
		recordTaskResult(resultKey, state.score, questionSets[mode].length, state.correctWords);
		if (mode === "boss") completeModule("boss");
		if (mode !== "boss") updateAssessmentProgress();
	} else {
		state.index += 1;
		state.selected = null;
		state.answered = false;
		state.feedback = "";
	}
	renderActivityPanel();
}

function handleActivityClick(event) {
	const button = event.target.closest("[data-action]");
	if (!button) return;
	const action = button.dataset.action;
	if (action === "dismiss-achievement") {
		progress.pendingAchievement = null;
		progress.celebratedAchievement = null;
		renderActivityPanel();
		return;
	}
	if (action === "speak") speakWord(button.dataset.word);
	if (action === "complete-vocab") {
		const words = vocabulary.map((item) => item.word);
		recordTaskResult("vocab", words.length, words.length, words);
		completeModule("vocab");
		renderActivityPanel();
	}
	if (action === "flip-card") {
		progress.flashRevealed = !progress.flashRevealed;
		if (progress.flashRevealed && !progress.flashSeen.has(progress.flashIndex)) {
			progress.flashSeen.add(progress.flashIndex);
			progress.xp += 1;
			updateStats();
			speakWord(vocabulary[progress.flashIndex].word);
		}
		renderActivityPanel();
	}
	if (action === "next-card") {
		if (!progress.flashResponses.has(progress.flashIndex)) return;
		if (progress.flashIndex < vocabulary.length - 1) {
			progress.flashIndex += 1;
		} else {
			progress.flashFinished = true;
			const knownWords = [...progress.flashResponses.entries()].filter(([, known]) => known).map(([index]) => vocabulary[index].word);
			const reviewWords = [...progress.flashResponses.entries()].filter(([, known]) => !known).map(([index]) => vocabulary[index].word);
			recordTaskResult("flashcards", knownWords.length, vocabulary.length, knownWords, "Words you know", reviewWords);
		}
		progress.flashRevealed = false;
		updatePracticeProgress();
		renderActivityPanel();
	}
	if (action === "previous-card") {
		if (progress.flashIndex > 0) progress.flashIndex -= 1;
		progress.flashRevealed = false;
		renderActivityPanel();
	}
	if (action === "flash-response") {
		const knowsWord = button.dataset.known === "true";
		if (!progress.flashResponses.has(progress.flashIndex)) recordAnswer(knowsWord);
		progress.flashResponses.set(progress.flashIndex, knowsWord);
		renderActivityPanel();
	}
	if (action === "match-select") {
		const pair = Number(button.dataset.pair);
		if (button.dataset.side === "word") progress.selectedWord = pair;
		else progress.selectedMeaning = pair;
		if (progress.selectedWord !== null && progress.selectedMeaning !== null) {
			const isCorrect = progress.selectedWord === progress.selectedMeaning;
			progress.matchAttempts += 1;
			progress.matchFeedback = isCorrect ? "Correct match!" : "Those meanings do not match. Try another pair.";
			recordAnswer(isCorrect);
			if (isCorrect) {
				progress.matchCorrect += 1;
				progress.matchedPairs.add(pair);
			}
			if (progress.matchedPairs.size === vocabulary.length) {
				const matchedWords = [...progress.matchedPairs].map((index) => vocabulary[index].word);
				recordTaskResult("match", progress.matchCorrect, vocabulary.length, matchedWords);
			}
			progress.selectedWord = null;
			progress.selectedMeaning = null;
			updatePracticeProgress();
		}
		renderActivityPanel();
	}
	if (action === "choose-answer") {
		const state = progress.quiz[button.dataset.mode];
		if (!state.answered) state.selected = Number(button.dataset.index);
		renderActivityPanel();
	}
	if (action === "check-answer") checkQuizAnswer(button.dataset.mode);
	if (action === "next-question") nextQuizQuestion(button.dataset.mode);
	if (action === "restart-quiz") {
		progress.quiz[button.dataset.mode] = makeQuizState();
		delete progress.taskResults[button.dataset.mode === "boss" ? "finalboss" : button.dataset.mode];
		renderActivityPanel();
	}
	if (action === "fill-check") {
		const item = questionSets.fillblank[progress.fillIndex];
		const isCorrect = progress.fillValue.trim().toLowerCase() === item.answer;
		progress.fillAnswered = true;
		progress.fillFeedback = isCorrect ? "Correct!" : `Answer: ${item.answer}`;
		if (isCorrect) {
			progress.fillScore += 1;
			progress.fillCorrectWords.push(item.answer);
		}
		recordAnswer(isCorrect);
		renderActivityPanel();
	}
	if (action === "fill-next") {
		if (progress.fillIndex === questionSets.fillblank.length - 1) {
			progress.fillDone = true;
			recordTaskResult("fillblank", progress.fillScore, questionSets.fillblank.length, progress.fillCorrectWords);
			updateAssessmentProgress();
		} else {
			progress.fillIndex += 1;
			progress.fillValue = "";
			progress.fillAnswered = false;
			progress.fillFeedback = "";
		}
		renderActivityPanel();
	}
	if (action === "restart-fill") {
		progress.fillIndex = 0;
		progress.fillValue = "";
		progress.fillAnswered = false;
		progress.fillFeedback = "";
		progress.fillScore = 0;
		progress.fillCorrectWords = [];
		progress.fillDone = false;
		delete progress.taskResults.fillblank;
		renderActivityPanel();
	}
	if (action === "technique-done" && !progress.technicsRead) {
		progress.technicsRead = true;
		progress.xp += 5;
		recordTaskResult("technique", 5, 5, ["Skim the article", "Find the key details", "Use vocabulary in context", "Separate claims from evidence", "Check True / False / Not Given"], "Kasparov reading tips completed");
		updateStats();
		renderActivityPanel();
	}
}

activityPanel.addEventListener("click", handleActivityClick);
activityPanel.addEventListener("keydown", (event) => {
	if (event.key === "Escape" && progress.pendingAchievement) {
		progress.pendingAchievement = null;
		progress.celebratedAchievement = null;
		renderActivityPanel();
	}
});
activityPanel.addEventListener("input", (event) => {
	if (event.target.id === "fillAnswer") {
		progress.fillValue = event.target.value;
		const checkButton = activityPanel.querySelector('[data-action="fill-check"]');
		if (checkButton) checkButton.disabled = !progress.fillValue.trim();
	}
});

for (const tab of document.querySelectorAll(".lesson-tab")) {
	tab.addEventListener("click", () => {
		playInterfaceSound();
		selectTab(tab.dataset.tab);
	});
}

function applyTheme(theme) {
	document.body.classList.remove("dark-mode", "theme-light", "theme-nature", "theme-blue");
	if (theme === "dark") document.body.classList.add("dark-mode");
	else document.body.classList.add(`theme-${theme}`);
	document.querySelector("#themeToggle").value = theme;
}

document.querySelector("#themeToggle").addEventListener("change", (event) => {
	applyTheme(event.currentTarget.value);
});

document.querySelector("#soundToggle").addEventListener("click", (event) => {
	progress.soundOn = !progress.soundOn;
	event.currentTarget.textContent = progress.soundOn ? "🔊 Sound on" : "🔇 Sound off";
	event.currentTarget.setAttribute("aria-pressed", String(progress.soundOn));
	if (progress.soundOn) speakWord("Education");
	else if ("speechSynthesis" in window) window.speechSynthesis.cancel();
});

function adjustVolume(amount) {
	progress.volume = Math.min(1, Math.max(0.1, Math.round((progress.volume + amount) * 10) / 10));
	document.querySelector("#volumeLevel").textContent = `${Math.round(progress.volume * 100)}%`;
}

document.querySelector("#volumeDown").addEventListener("click", () => adjustVolume(-0.1));
document.querySelector("#volumeUp").addEventListener("click", () => adjustVolume(0.1));

document.querySelector("#fontDown").addEventListener("click", () => {
	const currentSize = Number.parseInt(getComputedStyle(articlePanel).fontSize, 10);
	articlePanel.style.fontSize = `${Math.max(16, currentSize - 1)}px`;
});

document.querySelector("#fontUp").addEventListener("click", () => {
	const currentSize = Number.parseInt(getComputedStyle(articlePanel).fontSize, 10);
	articlePanel.style.fontSize = `${Math.min(28, currentSize + 1)}px`;
});

function resetLessonProgress() {
	progress.xp = 60;
	progress.streak = 0;
	progress.completed = { article: false, vocab: false, practice: false, assessment: false, boss: false };
	progress.activeTab = "article";
	progress.soundOn = true;
	progress.volume = 0.8;
	progress.flashIndex = 0;
	progress.flashRevealed = false;
	progress.flashSeen.clear();
	progress.flashResponses.clear();
	progress.flashFinished = false;
	progress.matchedPairs.clear();
	progress.matchAttempts = 0;
	progress.matchCorrect = 0;
	progress.selectedWord = null;
	progress.selectedMeaning = null;
	progress.matchFeedback = "";
	progress.technicsRead = false;
	progress.taskResults = {};
	progress.pendingAchievement = null;
	progress.celebratedAchievement = null;
	progress.quiz = Object.fromEntries(Object.keys(questionSets).filter((key) => key !== "fillblank").map((key) => [key, makeQuizState()]));
	progress.fillIndex = 0;
	progress.fillValue = "";
	progress.fillAnswered = false;
	progress.fillFeedback = "";
	progress.fillScore = 0;
	progress.fillCorrectWords = [];
	progress.fillDone = false;
	if ("speechSynthesis" in window) window.speechSynthesis.cancel();
	applyTheme("dark");
	document.querySelector("#soundToggle").textContent = "🔊 Sound on";
	document.querySelector("#soundToggle").setAttribute("aria-pressed", "true");
	document.querySelector("#volumeLevel").textContent = "80%";
	articlePanel.style.removeProperty("font-size");
	closeTerms();
	updateStats();
}

document.querySelector("#signOut").addEventListener("click", () => {
	saveActiveLearnerRecord();
	activeRecordId = null;
	sessionStartedAt = 0;
	learnerName.value = "";
	learnerWelcome.textContent = "";
	resetLessonProgress();
	showView("intro");
});

activityPanel.setAttribute("role", "tabpanel");
