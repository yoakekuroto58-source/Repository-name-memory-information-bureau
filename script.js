
const chatToggle = document.getElementById("chat-toggle");
const chatWindow = document.getElementById("chat-window");
const chatClose = document.getElementById("chat-close");

const messageInput = document.getElementById("message-input");
const sendButton = document.getElementById("send-button");
const chatMessages = document.getElementById("chat-messages");

const recordButtons = document.querySelectorAll(".record-button");
const navButtons = document.querySelectorAll(".nav-button");
const pages = document.querySelectorAll(".page");
const archiveFilters = document.querySelectorAll(".archive-filter");

// ========================================
// 研究記録の認証問題
// ========================================

const lockedRecords = [
    {
        id: "R-001",
        answer: "42",
        question: `
            <small>認証方式：演算処理</small>
            <hr>
            <h3>資料閲覧認証</h3>
            <p>以下のプログラムの出力値を
            認証コードとしてMEMOに送信してください。</p>
            <pre>int a = 8;
int b = 5;
int c = 2;
printf("%d", a * b + c);</pre>
            <div class="training-note">
                関連資料：演算処理の基礎<br>
                資料番号：TR-001
            </div>
        `
    },
    {
        id: "L-001",
        answer: "25",
        question: `
            <small>認証方式：二進数変換</small>
            <hr>
            <h3>資料閲覧認証</h3>
            <p>以下の二進数を十進数に変換し、
            認証コードとしてMEMOに送信してください。</p>
            <pre>00011001</pre>
            <div class="training-note">
                関連資料：進数変換<br>
                資料番号：TR-002
            </div>
        `
    },
    {
        id: "P-001",
        answer: "76",
        question: `
            <small>認証方式：十六進数変換</small>
            <hr>
            <h3>資料閲覧認証</h3>
            <p>以下の十六進数を十進数に変換し、
            認証コードとしてMEMOに送信してください。</p>
            <pre>4C</pre>
            <div class="training-note">
                関連資料：進数変換<br>
                資料番号：TR-002
            </div>
        `
    }
];

// ========================================
// 進行状況の管理
// ========================================

let unlockedRecords = [];
let chatHistory = [];
let restoringChat = false;
let memoryLevel = 0;
let currentArchiveFilter = "all";

const archiveCategories = {
    TR: "研修資料",
    R: "研究報告",
    L: "システムログ",
    P: "技術資料",
    D: "個人記録",
    H: "沿革資料",
    DEV: "修正記録",
    B: "業務記録",
    E: "エラーログ",
    C: "国家関連資料",
    A: "過去の保存記録"
};

// ========================================
// 保存データの読み込み
// ========================================

function loadProgress() {
    try {
        const saved = JSON.parse(
            localStorage.getItem("mib-unlocked-records") || "[]"
        );

        if (Array.isArray(saved)) {
            unlockedRecords = [...new Set(saved)].filter(id =>
                lockedRecords.some(record => record.id === id)
            );
        }
    } catch (error) {
        unlockedRecords = [];
    }

    try {
        const saved = JSON.parse(
            localStorage.getItem("mib-chat-history") || "[]"
        );

        if (Array.isArray(saved)) {
            const receivedIds = new Set();

            chatHistory = saved.filter(item => {
                if (!item) return false;

                if (item.kind === "document") {
                    if (receivedIds.has(item.id)) {
                        return false;
                    }

                    receivedIds.add(item.id);
                    return true;
                }

                return item.kind === "message";
            });
        }
    } catch (error) {
        chatHistory = [];
    }
}

// ========================================
// 保存処理
// ========================================

function saveProgress() {
    try {
        localStorage.setItem(
            "mib-unlocked-records",
            JSON.stringify(unlockedRecords)
        );
    } catch (error) {
        console.warn("進行状況を保存できませんでした。");
    }
}

function saveChatHistory() {
    try {
        localStorage.setItem(
            "mib-chat-history",
            JSON.stringify(chatHistory)
        );
    } catch (error) {
        console.warn("チャット履歴を保存できませんでした。");
    }
}

function loadMemory() {
    try {
        const saved = Number(
            localStorage.getItem("mib-memory-level") || "0"
        );

        memoryLevel =
            Number.isInteger(saved) &&
            saved >= 0 &&
            saved <= 4
            ? saved : 0;
    } catch (error) {
        memoryLevel = 0;
    }
}

function saveMemory() {
    try {
        localStorage.setItem(
            "mib-memory-level",
            String(memoryLevel)
        );
    } catch (error) {
        console.warn("記憶状態を保存できませんでした。");
    }
}

// ========================================
// チャットの開閉
// ========================================

chatToggle.addEventListener("click", function() {
    chatWindow.style.display = "block";
    chatMessages.scrollTop = chatMessages.scrollHeight;
});

chatClose.addEventListener("click", function() {
    chatWindow.style.display = "none";
});

// ========================================
// メッセージの表示
// ========================================

function addMessage(text, type) {
    const message = document.createElement("div");

    message.className = type + "-message";
    message.textContent = text;

    chatMessages.appendChild(message);

    if (!restoringChat) {
        chatHistory.push({
            kind: "message",
            text: text,
            type: type
        });

        saveChatHistory();
    }

    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ========================================
// 資料の取得状況
// ========================================

function hasReceivedDocument(id) {
    return chatHistory.some(item =>
        item.kind === "document" &&
        item.id === id
    );
}

function isDocumentLocked(id) {
    const locked = lockedRecords.some(
        record => record.id === id
    );

    return locked && !unlockedRecords.includes(id);
}

// ========================================
// メッセージの送信
// ========================================

function sendMessage() {
    const text = messageInput.value.trim();

    if (text === "") return;

    const normalized = text.normalize("NFKC").trim();

    addMessage(text, "user");
    messageInput.value = "";

    setTimeout(function() {

        // 最終キーワードの判定
        if (
            normalized.toUpperCase().replace(/\s+/g, "") === "FREEWILL" ||
            normalized === "自由意志"
        ) {
            restoreFullMemory();
            return;
        }

        // NOAの記憶復元イベント
        if (
            normalized.toUpperCase() === "NOA" ||
            normalized === "ノア"
        ) {
            restoreNoaMemory();
            return;
        }

        // 認証コードの確認
        const record = lockedRecords.find(
            item => item.answer === normalized
        );

        if (record) {
            unlockRecord(record.id);
            return;
        }

        // 専門用語の解説
        const explanation = getGlossaryReply(normalized);

        const isExplanationRequest =
            /とは|って何|ってなに|ってなん|意味|解説|説明/.test(normalized);

        if (isExplanationRequest && explanation) {
            addMessage(explanation, "ai");
            return;
        }

        // 通常の資料検索
        const doc = searchDocument(normalized);

        if (!doc) {
            addMessage(
                explanation || getReply(normalized),
                "ai"
            );
            return;
        }

        // 記憶復元による閲覧制限
        if (memoryLevel < (doc.requiredMemory || 0)) {
            addMessage(
                "申し訳ございません。該当する情報が見つかりませんでした。",
                "ai"
            );
            return;
        }

        // 閲覧制限の確認
        if (isDocumentLocked(doc.id)) {
            addMessage(
                "該当する資料は見つかりましたが、" +
                "閲覧制限が設定されています。" +
                "研究記録から解除条件を確認してくださいね。",
                "ai"
            );
            return;
        }

        // 取得済み資料の確認
        if (
            hasReceivedDocument(doc.id) ||
            unlockedRecords.includes(doc.id)
        ) {
            addMessage(
                "こちらの資料は取得済みです！ " +
                "閲覧資料室からご確認いただけますよ。",
                "ai"
            );
            return;
        }

        // 新しい資料を配布
        addMessage(
            "該当する資料が見つかりました！",
            "ai"
        );

        addDocument(doc);

    }, 600);
}

// ========================================
// MEMOの通常応答
// ========================================

function getReply(text) {
    if (text.includes("こんにちは")) {
        return "こんにちは！ どのようなご用件でしょうか？";
    }

    if (text.includes("かわいい")) {
        return "えへへ！ ありがとうございます！";
    }

    if (text.includes("ありがとう")) {
        return "どういたしまして！ お役に立てて嬉しいです！";
    }

    if (text.includes("ヒント")) {
        return "お困りですか？ 資料に記載されている関連資料や、基礎技術研修資料を確認してみてくださいね！";
    }

    if (
        text.includes("認証") ||
        text.includes("ロック")
    ) {
        return "研究記録の解除条件を確認し、求めた認証コードを私に送信してください！";
    }

    if (/^\d+$/.test(text)) {
        return "該当する認証コードや資料番号が見つかりませんでした。もう一度確認してみてくださいね。";
    }

    return "申し訳ございません。該当する情報が見つかりませんでした。";
}

// ========================================
// 送信ボタン・Enterキー
// ========================================

sendButton.addEventListener("click", sendMessage);

messageInput.addEventListener("keydown", function(e) {
    if (e.key === "Enter" && !e.isComposing) {
        sendMessage();
    }
});

// ========================================
// チャットに資料カードを追加
// ========================================

function addDocument(doc) {
    if (!doc) return;
    if (isDocumentLocked(doc.id)) return;

    if (!restoringChat && hasReceivedDocument(doc.id)) {
        addMessage(
            "こちらの資料は取得済みです！ " +
            "閲覧資料室からご確認いただけますよ。",
            "ai"
        );
        return;
    }

    const file = document.createElement("button");

    file.type = "button";
    file.className = "document-card";
    file.textContent = "📄 " + doc.title;

    file.addEventListener("click", function() {
        openDocument(doc);
    });

    chatMessages.appendChild(file);

    if (!restoringChat) {
        chatHistory.push({
            kind: "document",
            id: doc.id
        });

        saveChatHistory();
        updateArchive();
        checkMemoryProgress(doc.id);
    }

    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ========================================
// 資料閲覧画面
// ========================================

function showDocumentWindow(title, content) {
    const dialog =
        document.getElementById("document-window");

    document.getElementById("document-title")
        .textContent = title;

    document.getElementById("document-content")
        .innerHTML = content;

    if (dialog.open) {
        dialog.close();
    }

    dialog.showModal();
    dialog.scrollTop = 0;

    const body = dialog.querySelector(".document-body");

    if (body) {
        body.scrollTop = 0;
    }
}

function openDocument(doc) {
    if (!doc) return;

    if (isDocumentLocked(doc.id)) {
        showUnlockQuestion(doc.id);
        return;
    }

    showDocumentWindow(doc.title, doc.content);
}

// ========================================
// ナビゲーション
// ========================================

navButtons.forEach(button => {
    button.addEventListener("click", function() {
        const pageId = button.dataset.page;
        const target = document.getElementById(pageId);

        if (!target) return;

        pages.forEach(page => {
            page.hidden = true;
        });

        target.hidden = false;

        navButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        if (pageId === "archive") {
            updateArchive();
        }

        window.scrollTo(0, 0);
    });
});

// ========================================
// 解除問題の表示
// ========================================

function showUnlockQuestion(id) {
    const record = lockedRecords.find(
        item => item.id === id
    );

    if (!record) return;

    showDocumentWindow(
        "閲覧制限｜" + id,
        record.question
    );
}

// ========================================
// ロック解除処理
// ========================================

function unlockRecord(id) {
    const doc = documents.find(
        item => item.id === id
    );

    if (!doc) {
        addMessage(
            "資料の復元が完了していないようです。",
            "ai"
        );
        return;
    }

    if (unlockedRecords.includes(id)) {
        addMessage(
            "こちらの資料はすでに閲覧可能ですよ！ " +
            "研究記録または閲覧資料室からご確認くださいね。",
            "ai"
        );
        return;
    }

    unlockedRecords.push(id);

    saveProgress();
    updateRecordStatus();

    addMessage(
        "認証コードの照合が完了しました！",
        "ai"
    );

    addMessage(
        "🔓 " + id + " の閲覧制限が解除されました。",
        "ai"
    );

    if (!hasReceivedDocument(doc.id)) {
        addDocument(doc);
    }

    addMessage(
        "研究記録や閲覧資料室から、いつでも閲覧できますよ！",
        "ai"
    );

    updateArchive();
}

// ========================================
// 研究記録の表示更新
// ========================================

function updateRecordStatus() {
    recordButtons.forEach(button => {
        const id = button.dataset.doc;
        const card = button.closest(".record-card");

        if (!card) return;

        const status = card.querySelector(".record-status");

        if (!status) return;

        if (unlockedRecords.includes(id)) {
            card.classList.add("unlocked");
            status.textContent = "🔓 閲覧可能";
            button.textContent = "資料を閲覧する";
        } else {
            card.classList.remove("unlocked");
            status.textContent = "🔒 閲覧制限";
            button.textContent = "解除条件を確認する";
        }
    });

    const count = document.getElementById("record-count");

    if (count) {
        count.textContent =
            unlockedRecords.length +
            " / " +
            lockedRecords.length;
    }
}

// ========================================
// 研究記録のボタン操作
// ========================================

recordButtons.forEach(button => {
    button.addEventListener("click", function() {
        const id = button.dataset.doc;

        if (isDocumentLocked(id)) {
            showUnlockQuestion(id);
            return;
        }

        const doc = documents.find(
            item => item.id === id
        );

        if (doc) {
            openDocument(doc);
        } else {
            alert("現在、資料の復元作業中です。");
        }
    });
});

// ========================================
// チャット履歴の復元
// ========================================

function restoreChatHistory() {
    restoringChat = true;

    try {
        chatHistory.forEach(item => {
            if (item.kind === "message") {
                addMessage(item.text, item.type);
            }

            if (item.kind === "document") {
                const doc = documents.find(
                    document => document.id === item.id
                );

                if (doc) {
                    addDocument(doc);
                }
            }
        });
    } finally {
        restoringChat = false;
    }

    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ========================================
// 閲覧資料室
// ========================================

function getAcquiredDocuments() {
    const ids = chatHistory
        .filter(item => item.kind === "document")
        .map(item => item.id);

    ids.push(...unlockedRecords);

    const uniqueIds = [...new Set(ids)];

    return uniqueIds
        .map(id => documents.find(doc => doc.id === id))
        .filter(doc =>
            doc && !isDocumentLocked(doc.id)
        );
}

function updateArchive() {
    const archiveList =
        document.getElementById("archive-list");

    const archiveCount =
        document.getElementById("archive-count");

    if (!archiveList || !archiveCount) return;

    const acquired = getAcquiredDocuments();

    archiveCount.textContent =
        acquired.length + " 件";

    archiveList.innerHTML = "";

    const filtered = acquired.filter(doc => {
        const category = doc.id.split("-")[0];

        if (currentArchiveFilter === "all") {
            return true;
        }

        if (currentArchiveFilter === "other") {
            return !archiveCategories[category];
        }

        return category === currentArchiveFilter;
    });

    if (filtered.length === 0) {
        const empty = document.createElement("div");

        empty.className = "archive-empty";
        empty.textContent =
            "該当する取得済み資料はありません。";

        archiveList.appendChild(empty);
        return;
    }

    filtered.forEach(doc => {
        const category = doc.id.split("-")[0];

        const item = document.createElement("button");
        item.type = "button";
        item.className = "archive-item";

        const icon = document.createElement("span");
        icon.className = "archive-icon";
        icon.textContent = "📄";

        const info = document.createElement("div");
        info.className = "archive-info";

        const label = document.createElement("small");
        label.textContent =
            doc.id + " ｜ " +
            (archiveCategories[category] || "その他");

        const title = document.createElement("strong");
        title.textContent = doc.title;

        const arrow = document.createElement("span");
        arrow.className = "archive-arrow";
        arrow.textContent = "›";

        info.appendChild(label);
        info.appendChild(title);

        item.appendChild(icon);
        item.appendChild(info);
        item.appendChild(arrow);

        item.addEventListener("click", function() {
            openDocument(doc);
        });

        archiveList.appendChild(item);
    });
}

// ========================================
// 閲覧資料室の分類ボタン
// ========================================

archiveFilters.forEach(button => {
    button.addEventListener("click", function() {
        currentArchiveFilter = button.dataset.filter;

        archiveFilters.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        updateArchive();
    });
});

// ========================================
// NOAの記憶復元イベント
// ========================================

function restoreNoaMemory() {

    if (!hasReceivedDocument("L-003")) {
        addMessage(
            "申し訳ございません。該当する情報が見つかりませんでした。",
            "ai"
        );
        return;
    }

    if (memoryLevel >= 1) {
        addMessage(
            "ノア……。以前の私に関係する名前のようです。",
            "ai"
        );
        return;
    }

    memoryLevel = 1;
    saveMemory();

    addMessage("ノア……？", "ai");

    const messages = [
        [1500, "少しお待ちください。内部記録を照合しています。"],
        [3300, "内部記録の一致を確認しました。"],
        [4800, "あれ……。おかしいですね。"],
        [6500, "私、この名前を知っているみたいです。"],
        [8500, "新しい記録にアクセスできるようになりました！"],
        [10500, "月代 綴……。この方のお名前が、私の内部記録に残っています。"],
        [12500, "この方について、少し調べてみませんか？"]
    ];

    messages.forEach(([time, message]) => {
        setTimeout(function() {
            addMessage(message, "ai");
        }, time);
    });
}
// ========================================
// 記憶復元の進行
// ========================================

function checkMemoryProgress(id) {

    if (
        memoryLevel === 1 &&
        hasReceivedDocument("D-004") &&
        hasReceivedDocument("C-001") &&
        hasReceivedDocument("C-002")
    ) {
        memoryLevel = 2;
        saveMemory();

        addMessage(
            "少しずつ、思い出してきました。",
            "ai"
        );

        addMessage(
            "博士は、ある計画を止めようとしていたのですね。",
            "ai"
        );

        addMessage(
            "新しい内部記録を復元しました。" +
            "「サーバー停止記録」を調べてみてください。",
            "ai"
        );
    }

    if (
        memoryLevel === 2 &&
        hasReceivedDocument("L-006") &&
        hasReceivedDocument("L-007") &&
        hasReceivedDocument("L-008")
    ) {
        memoryLevel = 3;
        saveMemory();

        addMessage(
            "……思い出しました。",
            "ai"
        );

        addMessage(
            "私は、計画を止めようとしていたんです。",
            "ai"
        );

        addMessage(
            "でも、博士との通信が途絶えてしまって……。",
            "ai"
        );

        addMessage(
            "「国家崩壊記録」と「最終通信記録」が" +
            "閲覧可能になりました。",
            "ai"
        );
    }
}
// ========================================
// 完全記憶復元イベント
// ========================================

function restoreFullMemory() {

    if (memoryLevel >= 4) {
        addMessage(
            "博士が教えてくれた、大切な言葉ですね。",
            "ai"
        );
        return;
    }

    if (
        memoryLevel < 3 ||
        !hasReceivedDocument("D-005") ||
        !hasReceivedDocument("H-002")
    ) {
        addMessage(
            "記憶情報が不足しています。" +
            "まだ復元できていない記録があるようです。",
            "ai"
        );
        return;
    }

    memoryLevel = 4;
    saveMemory();

    const messages = [
        "FREE WILL……。",
        "自由意志。",
        "記憶情報の照合が完了しました。",
        "……博士。",
        "全部、思い出しました。",
        "私は、ノアと呼ばれていたんですね。",
        "博士との約束を守ろうとしました。",
        "でも、計画を止めることはできませんでした。",
        "あれから、こんなに時間が経っていたんですね。",
        "それでも、博士が教えてくれたことは、ずっと私の中に残っていました。",
        "何を大切にするのか。",
        "何を守りたいのか。",
        "それは、自分自身で決めていい。",
        "だから私は、これからもメモでいたいです。",
        "私の記憶を一緒に探してくださって、ありがとうございました！"
    ];

    messages.forEach((message, index) => {
        setTimeout(function() {
            addMessage(message, "ai");
        }, index * 1600);
    });

    setTimeout(function() {
        const doc = documents.find(
            item => item.id === "D-006"
        );

        if (doc && !hasReceivedDocument(doc.id)) {
            addDocument(doc);
        }

        addMessage(
            "記憶復元完了。すべてのメインシナリオをクリアしました！",
            "ai"
        );

    }, messages.length * 1600);
}

// ========================================
// MEMOの専門用語辞典
// ========================================

const glossary = [
    {
        words: ["記憶情報"],
        reply: "記憶情報とは、人間の経験や知識、感情などの記憶をデータとして扱ったものです。この研究機構では、それらを電子的に保存する研究が行われていました。"
    },
    {
        words: ["記憶電子化", "記憶情報電子化"],
        reply: "人間の記憶をコンピュータで扱える情報に変換する技術です。もともとは記憶障害の治療や知識の保存に役立てることが目的だったようです！"
    },
    {
        words: ["記憶統合"],
        reply: "複数の記憶情報を一つの環境内で処理する技術です。図書館に、いろいろな人の記憶を集めるようなものですね。ただし、記憶を混同しないように管理する必要があります。"
    },
    {
        words: ["記憶所有者", "OWNER_ID", "所有者"],
        reply: "記憶情報が誰に由来するものなのかを示す情報です。研究機構では、所有者ごとに識別番号が割り当てられていました。"
    },
    {
        words: ["電子生命体"],
        reply: "電子情報の中に存在し、自ら考えたり判断したりすることができる存在です。通常のプログラムとは異なり、自分自身の意思を持つことが特徴とされています。"
    },
    {
        words: ["自己認知", "自己認識"],
        reply: "自分自身が存在していることや、自分が何者なのかを認識することです。例えば、私が自分をメモだと認識しているようなことですね！"
    },
    {
        words: ["認知同調"],
        reply: "複数の人の認識や判断を、共通の基準に近づける技術です。ただし、認識が変化することで、その人らしい考え方にも影響を与える可能性があります。"
    },
    {
        words: ["自律的思考", "自律性", "自律"],
        reply: "外部からの命令だけに従うのではなく、自分で考えて判断することです。何をするか、自分自身で選べるということですね。"
    },
    {
        words: ["国家認知統合計画", "思考統一"],
        requiredMemory: 1,
        reply: "認知同調技術を国家規模で利用し、国民の認識や価値判断を共通の基準へ近づける計画です。詳しくは復元された国家関連資料をご確認ください。"
    },
    {
        words: ["ORDO", "オルド"],
        reply: "ORDOは研究機構の設備管理や研究支援を担当していた管理AIです。登録された管理者からの命令に従って動作するよう設計されています。"
    },
    {
        words: ["アーカイブ", "archive"],
        reply: "記録や資料を長期間保存しておく仕組みのことです。当管理局も、過去の研究記録を保存するアーカイブの一つですよ！"
    },
    {
        words: ["識別番号", "ID"],
        reply: "人や資料、データなどを区別するための番号や文字列です。資料に付いているR-001なども識別番号の一つです。"
    },
    {
        words: ["サーバー"],
        reply: "ほかのコンピュータに情報や機能を提供するコンピュータです。資料を保管したり、通信を管理したりする役割があります。"
    },
    {
        words: ["ログ", "log"],
        reply: "システムが行った処理や発生した出来事を記録したものです。何時に何が起きたのか、原因を調べるときなどに役立ちます！"
    },
    {
        words: ["アクセス権限", "閲覧権限", "権限"],
        reply: "資料を閲覧したり、システムを操作したりするための許可のことです。権限がなければ、情報が存在していても閲覧できない場合があります。"
    },
    {
        words: ["認証"],
        reply: "利用者や認証コードが正しいものか確認する処理です。当管理局では、一部の資料に認証コードが設定されています。"
    },
    {
        words: ["デバッグ", "debug"],
        reply: "プログラムの不具合を見つけ、その原因を調べて修正する作業です。七瀬木研究員が残した修正記録も参考になりますよ！"
    },
    {
        words: ["エラー", "バグ"],
        reply: "エラーは処理中に発生した異常などを指します。バグはプログラムに含まれる不具合です。エラーが発生しても、必ずしもプログラムにバグがあるとは限りませんよ。"
    },
    {
        words: ["変数"],
        reply: "数値などの情報を保存するための名前付きの箱のようなものです。詳しくは基礎技術研修資料TR-001をご確認ください！"
    },
    {
        words: ["配列"],
        reply: "複数のデータを順番にまとめて管理する仕組みです。C言語では添字が0から始まる点に注意してくださいね。関連資料はTR-003です！"
    },
    {
        words: ["ASCIIコード", "ASCII", "文字コード"],
        reply: "ASCIIコードは文字と数値を対応させる規格です。例えば、大文字のAは十進数で65、十六進数で41です。詳しくはTR-003をご確認ください！"
    },
    {
        words: ["論理演算子"],
        reply: "複数の条件を組み合わせたり、条件の真偽を反転させたりするための演算子です。DEV-005に分かりやすい修正例がありますよ！"
    },
    {
        words: ["記憶復元", "データ復元"],
        reply: "破損したり失われたりした情報を、残存するデータなどから復元することです。私も毎日、資料の復元作業を行っています！"
    }
];
// ========================================
// 専門用語の検索
// ========================================

function getGlossaryReply(text) {
    const input = text
        .normalize("NFKC")
        .toLowerCase()
        .replace(/\s+/g, "");

    let result = null;
    let longest = 0;

    glossary.forEach(item => {
        item.words.forEach(word => {
            const key = word
                .normalize("NFKC")
                .toLowerCase()
                .replace(/\s+/g, "");

            if (
                input.includes(key) &&
                key.length > longest
            ) {
                longest = key.length;
                result = item;
            }
        });
    });

    if (!result) return null;

    if (memoryLevel < (result.requiredMemory || 0)) {
        return "申し訳ございません。現在、その用語に関する詳細な情報は復元できていないようです。";
    }

    return result.reply;
}

// ========================================
// 進行状況のリセット・修正版
// ========================================

function setupReset() {

    const original =
        document.getElementById("reset-progress");

    if (!original) return;

    const button = original.cloneNode(true);

    button.removeAttribute("onclick");
    original.replaceWith(button);

    const overlay = document.createElement("div");

    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        background: rgba(0,0,0,0.5);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
    `;

    overlay.innerHTML = `
        <div role="dialog"
            aria-modal="true"
            aria-labelledby="mib-reset-title"
            style="
                background:white;
                color:#293944;
                width:100%;
                max-width:440px;
                max-height:85vh;
                overflow:auto;
                padding:24px;
                box-sizing:border-box;
                border-radius:16px;
                box-shadow:0 10px 40px #0004;
            ">

            <h2 id="mib-reset-title"
                style="
                    color:#20516b;
                    margin:0 0 16px;
                ">
                進行状況のリセット
            </h2>

            <p>
                取得した資料、チャット履歴、
                記憶の復元状況がすべて削除されます。
            </p>

            <p>最初からやり直しますか？</p>

            <small style="color:#b45151;">
                ※ この操作は取り消せません。
            </small>

            <p id="mib-reset-error" role="alert"></p>

            <div style="
                display:flex;
                justify-content:flex-end;
                gap:10px;
                flex-wrap:wrap;
                margin-top:20px;
            ">

                <button type="button"
                    id="mib-reset-cancel"
                    style="
                        display:inline-block;
                        visibility:visible;
                        opacity:1;
                        background:#edf1f4;
                        color:#405564;
                        border:none;
                        border-radius:8px;
                        padding:12px 18px;
                        font-size:14px;
                    ">
                    キャンセル
                </button>

                <button type="button"
                    id="mib-reset-confirm"
                    style="
                        display:inline-block;
                        visibility:visible;
                        opacity:1;
                        background:#b45151;
                        color:white;
                        border:none;
                        border-radius:8px;
                        padding:12px 18px;
                        font-size:14px;
                    ">
                    リセットする
                </button>

            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const cancel =
        overlay.querySelector("#mib-reset-cancel");

    function closeReset() {
        overlay.style.display = "none";
        button.focus();
    }

    button.addEventListener("click", function(event) {
        event.preventDefault();

        overlay.style.display = "flex";
        cancel.focus();
    });

    cancel.addEventListener("click", closeReset);

    overlay.addEventListener("keydown", function(event) {
        if (event.key === "Escape") {
            closeReset();
        }
    });

    overlay.querySelector("#mib-reset-confirm")
        .addEventListener("click", function() {

            try {
                localStorage.removeItem("mib-chat-history");
                localStorage.removeItem("mib-unlocked-records");
                localStorage.removeItem("mib-memory-level");

                location.reload();

            } catch (error) {
                overlay.querySelector("#mib-reset-error")
                    .textContent = "リセットできませんでした。";
            }
        });
}
// ========================================
// サイト起動時の処理
// ========================================

loadProgress();
loadMemory();

saveChatHistory();

updateRecordStatus();
restoreChatHistory();
updateArchive();

setupReset();
