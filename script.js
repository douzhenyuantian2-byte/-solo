document.addEventListener("DOMContentLoaded", () => {

  // =========================================================
  // ルール
  // =========================================================
  /*
    【ゲームルール】

    ・プレイヤーは4人
      あなた / CPU1 / CPU2 / CPU3

    ・カードは17枚
      ♠ ♥ ♦ ♣ × 1～4
      ＋ ジョーカー1枚

    ・毎ラウンド
      1人だけ5枚、他の3人は4枚配られる。

    ・自分の番になったら、手札から1枚選んで
      次のプレイヤーへ渡す。

    ・次のプレイヤーは受け取ったカードを含めて
      5枚になり、その中から1枚を次へ渡す。
      これを繰り返す。

    ・以下のどちらかを4枚そろえると「あがり」
      ① 同じマーク4枚
      ② 同じ数字4枚

    ・ジョーカーは、同じマーク・同じ数字の
      どちらの4枚役にも代用できる。

    ・配札直後でも、カードを受け取った直後でも、
      あがり条件を満たした時点で勝利できる。

    ・ラウンド勝者は他3人からチップを受け取る。

    ・ジョーカーを含む役が成立している場合、
      設定されたジョーカー倍率が適用される。

    ・配札直後にあがった場合は特別倍率。
      通常役のみ     → ×5
      ジョーカー役   → ×7
      ジョーカーのみ → ×3

    ・誰もあがれない状態が長時間続かないよう、
      一定ターン数を超えると千日手防止処理が入る。
  */


  // =========================================================
  // 設定
  // =========================================================

  const SUITS = ["♠", "♥", "♦", "♣"];
  const NUMBERS = [1, 2, 3, 4];

  const STARTING_CHIPS = 1000;

  // 千日手防止
  const MAX_TURNS_WITHOUT_WIN = 120;

  let players = [];
  let deck = [];

  let currentPlayer = 0;
  let selectedCardIndex = null;

  let roundNumber = 1;
  let jokerMultiplier = 2;

  let bets = [100, 0, 0, 0];

  let roundActive = false;
  let gameFinished = false;

  let cpuTimer = null;
  let roundWinner = null;

  let dealWinMultiplier = null;

  let turnCount = 0;

  let cpuDifficulty = "normal";


  // =========================================================
  // HTML
  // =========================================================

  const setup = document.getElementById("setup");
  const game = document.getElementById("game");

  const startButton =
    document.getElementById("startButton");

  const restartButton =
    document.getElementById("restartButton");

  const passButton =
    document.getElementById("passButton");

  const winButton =
    document.getElementById("winButton");

  const message =
    document.getElementById("message");

  const turnPlayer =
    document.getElementById("turnPlayer");

  const multiplierDisplay =
    document.getElementById("multiplierDisplay");

  const result =
    document.getElementById("result");

  const betInput =
    document.getElementById("betInput");

  const nextBetInput =
    document.getElementById("nextBetInput");

  const setupChips =
    document.getElementById("setupChips");

  const roundNumberDisplay =
    document.getElementById("roundNumber");

  const nextRoundChips =
    document.getElementById("nextRoundChips");

  const chipAnimationLayer =
    document.getElementById("chipAnimationLayer");


  // =========================================================
  // ルール説明を最初に表示
  // =========================================================

  if (setup) {

    const existingRules =
      document.getElementById("gameRules");

    if (!existingRules) {

      const rules =
        document.createElement("div");

      rules.id = "gameRules";

      rules.innerHTML = `
        <div class="rules-box">
          <h2>ゲームルール</h2>

          <p>
            4人でカードを回して、同じマーク4枚
            または同じ数字4枚をそろえたら「あがり」です。
          </p>

          <p>
            ジョーカーは、どのマーク・数字のカードとしても
            代用できます。
          </p>

          <p>
            毎ラウンド17枚のカードを、
            1人だけ5枚・他の3人は4枚で配ります。
          </p>

          <p>
            自分の番では手札から1枚選び、
            次のプレイヤーへ渡します。
          </p>

          <p>
            配札直後やカードを受け取った直後に
            あがりが成立している場合も、その時点で勝利できます。
          </p>

          <p>
            勝者は他の3人からチップを獲得します。
            ジョーカーを含む役には倍率がかかります。
          </p>

          <p>
            長時間あがりが発生しない場合は、
            千日手防止処理が発動します。
          </p>
        </div>
      `;

      setup.insertBefore(
        rules,
        setup.firstChild
      );
    }
  }


  // =========================================================
  // CPU強さ選択
  // =========================================================

  let difficultySelect =
    document.getElementById("cpuDifficulty");

  if (!difficultySelect && setup) {

    const label =
      document.createElement("label");

    label.innerHTML = `
      CPUの強さ
      <select id="cpuDifficulty">
        <option value="weak">弱い</option>
        <option value="normal" selected>普通</option>
        <option value="strong">強い</option>
      </select>
    `;

    const jokerSelect =
      document.getElementById("jokerMultiplier");

    if (jokerSelect) {

      jokerSelect.parentElement.insertBefore(
        label,
        jokerSelect.parentElement
          .querySelector("#startButton")
      );

    }
    else {

      setup.appendChild(label);

    }

    difficultySelect =
      document.getElementById("cpuDifficulty");
  }


  // =========================================================
  // 初期表示
  // =========================================================

  if (setupChips) {
    setupChips.textContent =
      STARTING_CHIPS;
  }

  if (nextRoundChips) {
    nextRoundChips.textContent =
      STARTING_CHIPS;
  }

  if (result) {
    result.classList.add("hidden");
  }


  // =========================================================
  // 新規ゲーム
  // =========================================================

  if (startButton) {

    startButton.addEventListener(
      "click",
      startNewGame
    );

  }


  function startNewGame() {

    stopCPU();

    const firstBet =
      Number(betInput?.value);

    if (
      !Number.isFinite(firstBet) ||
      firstBet < 1
    ) {

      alert(
        "賭けチップを1以上にしてください。"
      );

      return;
    }


    if (firstBet > STARTING_CHIPS) {

      alert(
        "所持チップを超える賭けはできません。"
      );

      return;
    }


    const multiplierElement =
      document.getElementById(
        "jokerMultiplier"
      );

    if (multiplierElement) {

      jokerMultiplier =
        Number(
          multiplierElement.value
        ) || 2;

    }


    if (difficultySelect) {

      cpuDifficulty =
        difficultySelect.value ||
        "normal";

    }


    players = [
      createPlayer("あなた"),
      createPlayer("CPU 1"),
      createPlayer("CPU 2"),
      createPlayer("CPU 3")
    ];


    bets = [
      firstBet,
      0,
      0,
      0
    ];


    roundNumber = 1;
    roundActive = false;
    gameFinished = false;
    roundWinner = null;
    dealWinMultiplier = null;
    turnCount = 0;


    if (setup) {
      setup.classList.add("hidden");
    }

    if (game) {
      game.classList.remove("hidden");
    }

    if (multiplierDisplay) {

      multiplierDisplay.textContent =
        jokerMultiplier;

    }


    startRound();
  }


  function createPlayer(name) {

    return {
      name: name,
      chips: STARTING_CHIPS,
      hand: []
    };

  }


  // =========================================================
  // ラウンド開始
  // =========================================================

  function startRound() {

    stopCPU();

    roundWinner = null;
    dealWinMultiplier = null;
    roundActive = false;
    selectedCardIndex = null;
    turnCount = 0;


    if (players.length !== 4) {
      return;
    }


    if (
      players.some(
        player =>
          player.chips <= 0
      )
    ) {

      finishGame();

      return;
    }


    // =======================================================
    // 自分の賭け
    // =======================================================

    if (roundNumber > 1) {

      const nextBet =
        Number(nextBetInput?.value);

      if (
        !Number.isFinite(nextBet) ||
        nextBet < 1
      ) {

        alert(
          "賭けチップを1以上にしてください。"
        );

        return;
      }


      if (
        nextBet >
        players[0].chips
      ) {

        alert(
          "所持チップを超える賭けはできません。"
        );

        if (nextBetInput) {

          nextBetInput.value =
            players[0].chips;

        }

        return;
      }


      bets[0] = nextBet;

    }


    // =======================================================
    // CPU賭け
    // =======================================================

    bets[1] =
      cpuBet(players[1]);

    bets[2] =
      cpuBet(players[2]);

    bets[3] =
      cpuBet(players[3]);


    // =======================================================
    // 配札
    // =======================================================

    createDeck();
    shuffle(deck);
    dealCards();


    // 5枚持っている人が最初のターン
    currentPlayer =
      players.findIndex(
        player =>
          player.hand.length === 5
      );


    if (currentPlayer === -1) {

      console.error(
        "5枚のプレイヤーが見つかりません。"
      );

      currentPlayer = 0;
    }


    roundActive = true;


    if (roundNumberDisplay) {

      roundNumberDisplay.textContent =
        roundNumber;

    }


    if (betInput) {
      betInput.disabled = true;
    }

    if (nextBetInput) {
      nextBetInput.disabled = true;
    }


    if (result) {
      result.classList.add("hidden");
    }


    // =======================================================
    // ★ 配札直後の全員あがり判定
    // =======================================================

    const dealWinner =
      findAnyWinningPlayer();


    if (dealWinner !== -1) {

      const winnerHand =
        players[dealWinner].hand;


      dealWinMultiplier =
        getDealWinMultiplier(
          winnerHand
        );


      currentPlayer =
        dealWinner;


      message.textContent =
        `${players[dealWinner].name}が配札時点であがり！`;


      render();


      setTimeout(
        () => {

          if (!roundActive) {
            return;
          }

          finishRound(
            dealWinner
          );

        },
        500
      );


      return;
    }


    message.textContent =
      `${players[currentPlayer].name}の番です。`;


    render();


    if (currentPlayer !== 0) {

      cpuTimer =
        setTimeout(
          cpuTurn,
          650
        );

    }

  }


  // =========================================================
  // 配札直後の勝者検索
  // =========================================================

  function findAnyWinningPlayer() {

    /*
      5枚の人だけを見るのではなく、
      4枚の人も含めて全員チェックする。

      これにより、

      ・自分が4枚で最初から役成立
      ・CPUが4枚で役成立
      ・5枚の人が役成立

      のすべてに対応。
    */

    for (
      let i = 0;
      i < players.length;
      i++
    ) {

      if (
        hasWinningHand(
          players[i].hand
        )
      ) {

        return i;

      }

    }


    return -1;
  }


  // =========================================================
  // 配札時倍率
  // =========================================================

  function getDealWinMultiplier(hand) {

    const hasJoker =
      hand.some(
        card =>
          card.joker
      );


    const normal =
      hand.filter(
        card =>
          !card.joker
      );


    let normalRole = false;


    for (const suit of SUITS) {

      const count =
        normal.filter(
          card =>
            card.suit === suit
        ).length;


      if (count >= 4) {

        normalRole = true;
        break;

      }

    }


    if (!normalRole) {

      for (const number of NUMBERS) {

        const count =
          normal.filter(
            card =>
              card.number === number
          ).length;


        if (count >= 4) {

          normalRole = true;
          break;

        }

      }

    }


    if (
      !normalRole &&
      !hasJoker
    ) {

      return null;

    }


    if (
      normalRole &&
      hasJoker
    ) {

      return 7;

    }


    if (
      normalRole &&
      !hasJoker
    ) {

      return 5;

    }


    return 3;
  }


  // =========================================================
  // CPU賭け
  // =========================================================

  function cpuBet(player) {

    const chips =
      player.chips;

    const values = [
      20,
      50,
      100,
      150,
      200
    ];


    const available =
      values.filter(
        value =>
          value <= chips
      );


    if (available.length === 0) {
      return chips;
    }


    let preferred;


    if (cpuDifficulty === "weak") {

      preferred = 50;

    }
    else if (cpuDifficulty === "normal") {

      preferred = 100;

    }
    else {

      preferred = 150;

    }


    const ratio =
      cpuDifficulty === "weak"
        ? 0.10
        : cpuDifficulty === "normal"
          ? 0.15
          : 0.20;


    const candidates =
      available.filter(
        value =>
          value <=
          Math.max(
            20,
            chips * ratio
          )
      );


    const pool =
      candidates.length > 0
        ? candidates
        : available;


    pool.sort(
      (a, b) =>
        Math.abs(a - preferred) -
        Math.abs(b - preferred)
    );


    const topCount =
      cpuDifficulty === "strong"
        ? Math.min(
            2,
            pool.length
          )
        : 1;


    return pool[
      Math.floor(
        Math.random() * topCount
      )
    ];

  }


  // =========================================================
  // デッキ
  // =========================================================

  function createDeck() {

    deck = [];


    for (const suit of SUITS) {

      for (const number of NUMBERS) {

        deck.push({
          suit: suit,
          number: number,
          joker: false
        });

      }

    }


    deck.push({
      suit: null,
      number: null,
      joker: true
    });

  }


  function shuffle(array) {

    for (
      let i = array.length - 1;
      i > 0;
      i--
    ) {

      const j =
        Math.floor(
          Math.random() * (i + 1)
        );


      [
        array[i],
        array[j]
      ] = [
        array[j],
        array[i]
      ];

    }

  }


  // =========================================================
  // 配札
  // =========================================================

  function dealCards() {

    players.forEach(
      player => {

        player.hand = [];

      }
    );


    const fiveCardPlayer =
      Math.floor(
        Math.random() * 4
      );


    // 5枚のプレイヤー
    for (let i = 0; i < 5; i++) {

      players[
        fiveCardPlayer
      ].hand.push(
        deck.shift()
      );

    }


    // その他3人は4枚
    for (
      let p = 0;
      p < 4;
      p++
    ) {

      if (
        p === fiveCardPlayer
      ) {
        continue;
      }


      for (let i = 0; i < 4; i++) {

        players[p].hand.push(
          deck.shift()
        );

      }

    }

  }


  // =========================================================
  // 表示
  // =========================================================

  function render() {

    if (players.length !== 4) {
      return;
    }


    if (turnPlayer) {

      turnPlayer.textContent =
        players[currentPlayer].name;

    }


    updateAllPlayerDisplays();


    for (
      let p = 0;
      p < 4;
      p++
    ) {

      const playerArea =
        document.getElementById(
          `player${p}`
        );


      if (!playerArea) {
        continue;
      }


      const hand =
        playerArea.querySelector(
          ".hand"
        );


      if (!hand) {
        continue;
      }


      hand.innerHTML = "";


      const oldWin =
        playerArea.querySelector(
          ".win-label"
        );


      if (oldWin) {
        oldWin.remove();
      }


      if (
        !roundActive &&
        roundWinner === p
      ) {

        const winLabel =
          document.createElement(
            "div"
          );


        winLabel.className =
          "win-label";


        winLabel.textContent =
          "WIN!";


        playerArea.insertBefore(
          winLabel,
          playerArea.firstChild
        );

      }


      const winningIndexes =
        (
          !roundActive &&
          roundWinner === p
        )
          ? getWinningCardIndexes(
              players[p].hand
            )
          : [];


      players[p].hand.forEach(
        (card, index) => {

          const element =
            document.createElement(
              "div"
            );


          element.className =
            "card";


          if (
            p !== 0 &&
            roundActive
          ) {

            element.classList.add(
              "back"
            );

            element.textContent =
              "★";

          }
          else {

            displayCard(
              element,
              card
            );

          }


          if (
            winningIndexes.includes(index)
          ) {

            element.classList.add(
              "winning-card"
            );

          }


          if (
            p === 0 &&
            roundActive &&
            currentPlayer === 0
          ) {

            element.classList.add(
              "selectable"
            );


            element.addEventListener(
              "click",
              () => {

                selectCard(index);

              }
            );


            if (
              selectedCardIndex === index
            ) {

              element.classList.add(
                "selected"
              );

            }

          }


          hand.appendChild(
            element
          );

        }
      );

    }


    updateButtons();

  }


  // =========================================================
  // カード表示
  // =========================================================

  function displayCard(element, card) {

    if (card.joker) {

      element.classList.add(
        "joker"
      );

      element.innerHTML =
        "★<br>JOKER";

      return;
    }


    element.innerHTML =
      `${card.suit}<br>${card.number}`;


    if (
      card.suit === "♥" ||
      card.suit === "♦"
    ) {

      element.classList.add(
        "red"
      );

    }

  }


  // =========================================================
  // チップ表示
  // =========================================================

  function updateAllPlayerDisplays() {

    if (players.length !== 4) {
      return;
    }


    for (
      let p = 0;
      p < 4;
      p++
    ) {

      const playerArea =
        document.getElementById(
          `player${p}`
        );


      if (!playerArea) {
        continue;
      }


      const chipElement =
        playerArea.querySelector(
          ".player-chips"
        );


      const betElement =
        playerArea.querySelector(
          ".player-bet"
        );


      if (chipElement) {

        chipElement.textContent =
          formatChips(
            players[p].chips
          );

      }


      if (betElement) {

        betElement.textContent =
          formatChips(
            bets[p]
          );

      }

    }


    if (
      nextRoundChips &&
      players[0]
    ) {

      nextRoundChips.textContent =
        formatChips(
          players[0].chips
        );

    }


    if (
      nextBetInput &&
      players[0]
    ) {

      nextBetInput.max =
        players[0].chips;

    }

  }


  function formatChips(value) {

    const number =
      Number(value) || 0;


    if (Number.isInteger(number)) {

      return number.toLocaleString();

    }


    return number
      .toFixed(2)
      .replace(/\.00$/, "");

  }


  // =========================================================
  // カード選択
  // =========================================================

  function selectCard(index) {

    if (
      !roundActive ||
      currentPlayer !== 0
    ) {
      return;
    }


    if (
      index < 0 ||
      index >= players[0].hand.length
    ) {
      return;
    }


    selectedCardIndex =
      index;


    message.textContent =
      "このカードを渡します。";


    render();

  }


  // =========================================================
  // ボタン
  // =========================================================

  function updateButtons() {

    if (passButton) {

      passButton.disabled =
        !roundActive ||
        currentPlayer !== 0 ||
        selectedCardIndex === null;

    }


    if (winButton) {

      winButton.disabled =
        !roundActive ||
        currentPlayer !== 0 ||
        !hasWinningHand(
          players[0].hand
        );

    }

  }


  // =========================================================
  // プレイヤーがカードを渡す
  // =========================================================

  if (passButton) {

    passButton.addEventListener(
      "click",
      () => {

        if (
          !roundActive ||
          currentPlayer !== 0 ||
          selectedCardIndex === null
        ) {
          return;
        }


        const index =
          selectedCardIndex;


        passCard(
          0,
          index
        );


        selectedCardIndex = null;


        /*
          ★重要

          カードを渡した直後ではなく、
          「次のプレイヤーが受け取った状態」
          を判定する。
        */

        currentPlayer =
          (currentPlayer + 1) % 4;


        turnCount++;


        if (
          checkWinnerAfterReceiving()
        ) {
          return;
        }


        render();


        message.textContent =
          `${players[currentPlayer].name}が考えています……`;


        if (
          currentPlayer !== 0
        ) {

          cpuTimer =
            setTimeout(
              cpuTurn,
              650
            );

        }

      }
    );

  }


  // =========================================================
  // カードを渡す
  // =========================================================

  function passCard(from, index) {

    const to =
      (from + 1) % 4;


    const card =
      players[from].hand.splice(
        index,
        1
      )[0];


    if (!card) {
      return false;
    }


    players[to].hand.push(card);

    return true;
  }


  // =========================================================
  // 受け取った直後のあがり判定
  // =========================================================

  function checkWinnerAfterReceiving() {

    if (!roundActive) {
      return true;
    }


    /*
      現在のプレイヤーは、
      今まさにカードを受け取った人。

      ここで即座に判定する。
    */

    if (
      hasWinningHand(
        players[currentPlayer].hand
      )
    ) {

      if (currentPlayer === 0) {

        message.textContent =
          "あがりです！";

      }
      else {

        message.textContent =
          `${players[currentPlayer].name}があがりました！`;

      }


      render();


      finishRound(
        currentPlayer
      );


      return true;
    }


    // 千日手防止
    if (
      turnCount >=
      MAX_TURNS_WITHOUT_WIN
    ) {

      handleDrawPrevention();

      return true;
    }


    return false;
  }


  // =========================================================
  // CPU
  // =========================================================

  function cpuTurn() {

    cpuTimer = null;


    if (!roundActive) {
      return;
    }


    const cpu =
      players[currentPlayer];


    /*
      念のためCPU自身の手札も
      ターン開始時にチェック。
    */

    if (
      hasWinningHand(
        cpu.hand
      )
    ) {

      finishRound(
        currentPlayer
      );

      return;
    }


    const index =
      chooseCPUCard(
        cpu.hand
      );


    passCard(
      currentPlayer,
      index
    );


    currentPlayer =
      (currentPlayer + 1) % 4;


    turnCount++;


    /*
      ★CPUからカードを受け取った人も
      即座にあがり判定。
    */

    if (
      checkWinnerAfterReceiving()
    ) {
      return;
    }


    render();


    if (
      currentPlayer === 0
    ) {

      message.textContent =
        "あなたの番です。カードを選んでください。";

      return;
    }


    message.textContent =
      `${players[currentPlayer].name}が考えています……`;


    cpuTimer =
      setTimeout(
        cpuTurn,
        650
      );

  }


  // =========================================================
  // 千日手防止
  // =========================================================

  function handleDrawPrevention() {

    if (!roundActive) {
      return;
    }


    stopCPU();

    roundActive = false;


    /*
      本当にランダムなまま再開すると
      また同じような状態になる可能性がある。

      そこで現在の手札を一度公開して、
      役に最も近いプレイヤーを勝者にする。
    */

    let bestPlayer = 0;
    let bestScore = -Infinity;


    players.forEach(
      (player, index) => {

        const score =
          evaluateHandStrength(
            player.hand
          );


        if (
          score > bestScore
        ) {

          bestScore = score;
          bestPlayer = index;

        }

      }
    );


    roundActive = true;


    message.textContent =
      "千日手防止：役に最も近いプレイヤーを判定します。";


    render();


    setTimeout(
      () => {

        if (!roundActive) {
          return;
        }


        finishRound(
          bestPlayer
        );

      },
      800
    );

  }


  function evaluateHandStrength(hand) {

    let best = 0;


    for (const suit of SUITS) {

      const count =
        hand.filter(
          card =>
            !card.joker &&
            card.suit === suit
        ).length;


      best =
        Math.max(
          best,
          count
        );

    }


    for (const number of NUMBERS) {

      const count =
        hand.filter(
          card =>
            !card.joker &&
            card.number === number
        ).length;


      best =
        Math.max(
          best,
          count
        );

    }


    const jokers =
      hand.filter(
        card =>
          card.joker
      ).length;


    return (
      best * 10 +
      jokers * 5 +
      hand.length
    );

  }


  // =========================================================
  // CPUカード選択
  // =========================================================

  function chooseCPUCard(hand) {

    if (cpuDifficulty === "weak") {

      return chooseWeakCPUCard(hand);

    }


    if (cpuDifficulty === "strong") {

      return chooseStrongCPUCard(hand);

    }


    return chooseNormalCPUCard(hand);

  }


  // =========================================================
  // 弱いCPU
  // =========================================================

  function chooseWeakCPUCard(hand) {

    let bestIndex = 0;
    let lowestScore = Infinity;


    hand.forEach(
      (card, index) => {

        if (card.joker) {
          return;
        }


        let score = 0;


        hand.forEach(
          other => {

            if (
              other === card ||
              other.joker
            ) {
              return;
            }


            if (
              other.suit === card.suit
            ) {

              score += 2;

            }


            if (
              other.number === card.number
            ) {

              score += 2;

            }

          }
        );


        if (
          score < lowestScore
        ) {

          lowestScore = score;
          bestIndex = index;

        }

      }
    );


    return bestIndex;

  }


  // =========================================================
  // 普通CPU
  // =========================================================

  function chooseNormalCPUCard(hand) {

    let bestIndex = 0;
    let bestScore = Infinity;


    hand.forEach(
      (card, index) => {

        let score =
          cardKeepValue(
            hand,
            card
          );


        if (card.joker) {

          score += 50;

        }


        if (!card.joker) {

          const sameSuit =
            hand.filter(
              other =>
                !other.joker &&
                other.suit === card.suit
            ).length;


          const sameNumber =
            hand.filter(
              other =>
                !other.joker &&
                other.number === card.number
            ).length;


          if (sameSuit >= 2) {
            score += 2;
          }

          if (sameNumber >= 2) {
            score += 2;
          }

        }


        if (
          score < bestScore
        ) {

          bestScore = score;
          bestIndex = index;

        }

      }
    );


    return bestIndex;

  }


  // =========================================================
  // 強いCPU
  // =========================================================

  function chooseStrongCPUCard(hand) {

    let bestIndex = 0;
    let bestScore = Infinity;


    hand.forEach(
      (card, index) => {

        let score =
          cardKeepValue(
            hand,
            card
          );


        // ジョーカーは非常に重要
        if (card.joker) {

          score += 100;

        }


        if (!card.joker) {

          const sameSuit =
            hand.filter(
              other =>
                !other.joker &&
                other.suit === card.suit
            ).length;


          const sameNumber =
            hand.filter(
              other =>
                !other.joker &&
                other.number === card.number
            ).length;


          if (sameSuit >= 2) {
            score += 4;
          }

          if (sameNumber >= 2) {
            score += 4;
          }


          if (sameSuit >= 3) {
            score += 8;
          }

          if (sameNumber >= 3) {
            score += 8;
          }


          score +=
            estimatePassedCardDanger(
              card
            );

        }


        if (
          score < bestScore
        ) {

          bestScore = score;
          bestIndex = index;

        }

      }
    );


    return bestIndex;

  }


  // =========================================================
  // CPUカード保持価値
  // =========================================================

  function cardKeepValue(hand, card) {

    if (card.joker) {
      return 100;
    }


    let score = 0;


    hand.forEach(
      other => {

        if (
          other === card ||
          other.joker
        ) {
          return;
        }


        if (
          other.suit === card.suit
        ) {

          score += 2;

        }


        if (
          other.number === card.number
        ) {

          score += 2;

        }

      }
    );


    return score;

  }


  // =========================================================
  // 次プレイヤーへの危険度
  // =========================================================

  function estimatePassedCardDanger(card) {

    if (card.joker) {
      return 100;
    }


    let danger = 1;


    /*
      現在見えていない相手の手札を
      完全に知っていることにはしない。

      あくまで一般的な危険度として評価する。
    */

    if (
      NUMBERS.includes(card.number)
    ) {

      danger += 1;

    }


    if (
      SUITS.includes(card.suit)
    ) {

      danger += 1;

    }


    return danger;

  }


  // =========================================================
  // あがりボタン
  // =========================================================

  if (winButton) {

    winButton.addEventListener(
      "click",
      () => {

        if (
          !roundActive ||
          currentPlayer !== 0
        ) {
          return;
        }


        if (
          !hasWinningHand(
            players[0].hand
          )
        ) {
          return;
        }


        stopCPU();

        finishRound(0);

      }
    );

  }


  // =========================================================
  // 役判定
  // =========================================================

  function hasWinningHand(hand) {

    if (!hand || hand.length === 0) {
      return false;
    }


    const jokers =
      hand.filter(
        card =>
          card.joker
      ).length;


    const normal =
      hand.filter(
        card =>
          !card.joker
      );


    // 同じマーク4枚
    for (const suit of SUITS) {

      const count =
        normal.filter(
          card =>
            card.suit === suit
        ).length;


      if (
        count + jokers >= 4
      ) {

        return true;

      }

    }


    // 同じ数字4枚
    for (const number of NUMBERS) {

      const count =
        normal.filter(
          card =>
            card.number === number
        ).length;


      if (
        count + jokers >= 4
      ) {

        return true;

      }

    }


    return false;

  }


  // =========================================================
  // 勝ち役カード
  // =========================================================

  function getWinningCardIndexes(hand) {

    const jokerIndexes = [];
    const normalIndexes = [];


    hand.forEach(
      (card, index) => {

        if (card.joker) {

          jokerIndexes.push(index);

        }
        else {

          normalIndexes.push(index);

        }

      }
    );


    // マーク役
    for (const suit of SUITS) {

      const matching =
        normalIndexes.filter(
          index =>
            hand[index].suit === suit
        );


      if (
        matching.length +
        jokerIndexes.length >= 4
      ) {

        return [
          ...matching,
          ...jokerIndexes.slice(
            0,
            Math.max(
              0,
              4 - matching.length
            )
          )
        ];

      }

    }


    // 数字役
    for (const number of NUMBERS) {

      const matching =
        normalIndexes.filter(
          index =>
            hand[index].number === number
        );


      if (
        matching.length +
        jokerIndexes.length >= 4
      ) {

        return [
          ...matching,
          ...jokerIndexes.slice(
            0,
            Math.max(
              0,
              4 - matching.length
            )
          )
        ];

      }

    }


    return [];

  }


  // =========================================================
  // 通常ラウンドのジョーカー倍率
  // =========================================================

  function hasJokerMultiplier(hand) {

    const hasJoker =
      hand.some(
        card =>
          card.joker
      );


    if (!hasJoker) {
      return false;
    }


    const normal =
      hand.filter(
        card =>
          !card.joker
      );


    for (const suit of SUITS) {

      if (
        normal.filter(
          card =>
            card.suit === suit
        ).length >= 4
      ) {

        return true;

      }

    }


    for (const number of NUMBERS) {

      if (
        normal.filter(
          card =>
            card.number === number
        ).length >= 4
      ) {

        return true;

      }

    }


    return false;

  }


  // =========================================================
  // ラウンド精算
  // =========================================================

  function finishRound(winnerIndex) {

    if (
      !players.length ||
      !roundActive
    ) {
      return;
    }


    stopCPU();

    roundActive = false;
    selectedCardIndex = null;
    roundWinner = winnerIndex;


    const winner =
      players[winnerIndex];


    let appliedSpecialMultiplier =
      dealWinMultiplier;


    const winnerHasJoker =
      hasJokerMultiplier(
        winner.hand
      );


    const transactions = [];


    for (
      let i = 0;
      i < 4;
      i++
    ) {

      if (
        i === winnerIndex
      ) {
        continue;
      }


      let amount =
        (
          bets[winnerIndex] +
          bets[i]
        ) / 2;


      let multiplier = 1;


      // 配札直後の特別倍率
      if (
        appliedSpecialMultiplier !== null
      ) {

        multiplier =
          appliedSpecialMultiplier;

      }
      else {

        if (winnerHasJoker) {

          multiplier *=
            jokerMultiplier;

        }


        if (
          players[i].hand.some(
            card =>
              card.joker
          )
        ) {

          multiplier *=
            jokerMultiplier;

        }

      }


      amount *= multiplier;


      amount =
        Math.round(
          amount * 100
        ) / 100;


      amount =
        Math.min(
          amount,
          players[i].chips
        );


      transactions.push({
        from: i,
        to: winnerIndex,
        amount: amount,
        multiplier: multiplier
      });

    }


    render();


    animateTransactions(
      transactions,
      () => {

        afterRoundFinished();

      }
    );

  }


  // =========================================================
  // 精算終了
  // =========================================================

  function afterRoundFinished() {

    updateAllPlayerDisplays();


    const bankrupt =
      players.some(
        player =>
          player.chips <= 0
      );


    if (bankrupt) {

      finishGame();

      return;
    }


    if (result) {

      result.classList.remove(
        "hidden"
      );

    }


    const currentChips =
      players[0].chips;


    if (nextRoundChips) {

      nextRoundChips.textContent =
        formatChips(
          currentChips
        );

    }


    if (nextBetInput) {

      nextBetInput.disabled = false;

      nextBetInput.max =
        currentChips;


      const currentValue =
        Number(
          nextBetInput.value
        );


      if (
        !Number.isFinite(currentValue) ||
        currentValue < 1
      ) {

        nextBetInput.value =
          Math.min(
            100,
            currentChips
          );

      }
      else {

        nextBetInput.value =
          Math.min(
            currentValue,
            currentChips
          );

      }

    }


    if (restartButton) {

      restartButton.disabled =
        false;

      restartButton.style.display =
        "";

      restartButton.textContent =
        "次のラウンド";

    }


    message.textContent =
      "次のラウンドの賭けチップを設定してください。";


    updateAllPlayerDisplays();

  }


  // =========================================================
  // 次のラウンド
  // =========================================================

  if (restartButton) {

    restartButton.addEventListener(
      "click",
      () => {

        if (gameFinished) {

          location.reload();

          return;

        }


        if (roundActive) {
          return;
        }


        const nextBet =
          Number(
            nextBetInput?.value
          );


        if (
          !Number.isFinite(nextBet) ||
          nextBet < 1
        ) {

          alert(
            "賭けチップを1以上にしてください。"
          );

          if (nextBetInput) {
            nextBetInput.focus();
          }

          return;

        }


        const currentChips =
          players[0].chips;


        if (
          nextBet >
          currentChips
        ) {

          alert(
            `所持チップは${formatChips(currentChips)}です。`
          );

          if (nextBetInput) {

            nextBetInput.value =
              currentChips;

            nextBetInput.focus();

          }

          return;

        }


        bets[0] =
          nextBet;


        roundNumber++;


        if (nextBetInput) {
          nextBetInput.disabled = true;
        }


        restartButton.disabled = true;


        startRound();

      }
    );

  }


  // =========================================================
  // ゲーム終了
  // =========================================================

  function finishGame() {

    stopCPU();

    roundActive = false;
    gameFinished = true;


    if (passButton) {
      passButton.disabled = true;
    }


    if (winButton) {
      winButton.disabled = true;
    }


    if (nextBetInput) {
      nextBetInput.disabled = true;
    }


    if (restartButton) {

      restartButton.textContent =
        "新しいゲーム";

      restartButton.disabled =
        false;

      restartButton.onclick =
        () => {

          location.reload();

        };

    }


    if (message) {

      message.textContent =
        "ゲーム終了";

    }


    if (result) {
      result.classList.add("hidden");
    }


    render();

  }


  // =========================================================
  // チップ演出
  // =========================================================

  function animateTransactions(
    transactions,
    callback
  ) {

    if (
      transactions.length === 0
    ) {

      callback();

      return;

    }


    let finished = 0;


    transactions.forEach(
      (
        transaction,
        index
      ) => {

        animateSingleTransaction(
          transaction,
          index,
          () => {

            players[
              transaction.from
            ].chips -=
              transaction.amount;


            players[
              transaction.to
            ].chips +=
              transaction.amount;


            updateAllPlayerDisplays();


            finished++;


            if (
              finished ===
              transactions.length
            ) {

              callback();

            }

          }
        );

      }
    );

  }


  // =========================================================
  // 1件のチップ演出
  // =========================================================

  function animateSingleTransaction(
    transaction,
    transactionIndex,
    callback
  ) {

    const fromPlayer =
      document.querySelector(
        `#player${transaction.from}`
      );


    const toPlayer =
      document.querySelector(
        `#player${transaction.to}`
      );


    if (
      !fromPlayer ||
      !toPlayer ||
      !chipAnimationLayer
    ) {

      callback();

      return;

    }


    const fromRect =
      fromPlayer.getBoundingClientRect();


    const toRect =
      toPlayer.getBoundingClientRect();


    const startX =
      fromRect.left +
      fromRect.width / 2;


    const startY =
      fromRect.top +
      fromRect.height / 2;


    const endX =
      toRect.left +
      toRect.width / 2;


    const endY =
      toRect.top +
      toRect.height / 2;


    const count =
      Math.min(
        8,
        Math.max(
          3,
          Math.ceil(
            transaction.amount / 25
          )
        )
      );


    let completed = 0;


    for (
      let i = 0;
      i < count;
      i++
    ) {

      const chip =
        document.createElement(
          "div"
        );


      chip.className =
        "flying-chip";


      chip.textContent =
        "¥";


      chip.style.left =
        `${startX}px`;


      chip.style.top =
        `${startY}px`;


      const randomX =
        (
          Math.random() - 0.5
        ) * 150;


      const randomY =
        (
          Math.random() - 0.5
        ) * 100;


      chip.style.setProperty(
        "--mid-x",
        `${randomX}px`
      );


      chip.style.setProperty(
        "--mid-y",
        `${randomY}px`
      );


      chip.style.setProperty(
        "--end-x",
        `${endX - startX}px`
      );


      chip.style.setProperty(
        "--end-y",
        `${endY - startY}px`
      );


      chip.style.animationDelay =
        `${
          i * 70 +
          transactionIndex * 100
        }ms`;


      chipAnimationLayer.appendChild(
        chip
      );


      chip.addEventListener(
        "animationend",
        () => {

          chip.remove();

          completed++;


          if (
            completed === count
          ) {

            callback();

          }

        }
      );

    }

  }


  // =========================================================
  // CPU停止
  // =========================================================

  function stopCPU() {

    if (cpuTimer !== null) {

      clearTimeout(
        cpuTimer
      );

      cpuTimer = null;

    }

  }

});