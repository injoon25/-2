const audio = new Audio('music.mp3');

// 1. 기본 샘플 채보 (녹화 기능으로 직접 만든 데이터로 덮어씌우세요!)
let beatmap = [
  { time: 1.5, lane: 0 },
  { time: 2.0, lane: 1 },
  { time: 2.5, lane: 2 },
  { time: 3.0, lane: 3 },
  { time: 3.5, lane: 1 },
  { time: 4.0, lane: 2 }
];

// 2. 키 바인딩 설정 (로컬 스토리지 연동)
let keyBindings = JSON.parse(localStorage.getItem('rhythmKeys')) || ['d', 'f', 'j', 'k'];
let changingLane = null;

const keyBtns = document.querySelectorAll('.key-btn');
const lanes = document.querySelectorAll('.lane');
const scoreEl = document.getElementById('score');
const comboEl = document.getElementById('combo');
const judgmentEl = document.getElementById('judgment');

// 버튼에 현재 설정된 키 표시
function updateKeyLabels() {
  keyBtns.forEach((btn, idx) => {
    btn.innerText = keyBindings[idx].toUpperCase();
  });
}
updateKeyLabels();

// 키 변경 버튼 클릭 이벤트
keyBtns.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    changingLane = idx;
    btn.innerText = '...';
  });
});

// 게임 상태 변수
let isPlaying = false;
let isRecording = false;
let recordedNotes = [];
let activeNotes = [];
let nextNoteIndex = 0;
let score = 0;
let combo = 0;

const NOTE_SPEED = 450; // 초당 픽셀 이동 속도
const HIT_LINE_Y = 450; // 판정선 위치 (520px - 70px)

// 게임 시작 버튼
document.getElementById('play-btn').addEventListener('click', () => {
  startGame(false);
});

// 채보 녹화 버튼
document.getElementById('record-btn').addEventListener('click', () => {
  startGame(true);
});

function startGame(recordMode) {
  // 초기화
  audio.pause();
  audio.currentTime = 0;
  activeNotes.forEach(n => n.el.remove());
  activeNotes = [];
  nextNoteIndex = 0;
  score = 0;
  combo = 0;
  scoreEl.innerText = 0;
  comboEl.innerText = 0;
  judgmentEl.innerText = '';

  isRecording = recordMode;
  recordedNotes = [];
  document.getElementById('record-box').classList.toggle('hidden', !recordMode);

  isPlaying = true;
  audio.play();
  requestAnimationFrame(gameLoop);
}

// 노래가 끝나면 녹화 결과 출력
audio.addEventListener('ended', () => {
  isPlaying = false;
  if (isRecording) {
    document.getElementById('record-output').value = JSON.stringify(recordedNotes, null, 2);
    alert('녹화 완료! 하단 박스의 코드를 복사해서 beatmap에 붙여넣으세요.');
  } else {
    showJudgment('FINISH!', '#00ffcc');
  }
});

// 메인 게임 루프
function gameLoop() {
  if (!isPlaying) return;
  const currentTime = audio.currentTime;

  // 플레이 모드일 때 노트 생성 및 이동
  if (!isRecording) {
    const spawnLeadTime = HIT_LINE_Y / NOTE_SPEED;

    while (nextNoteIndex < beatmap.length && beatmap[nextNoteIndex].time - spawnLeadTime <= currentTime) {
      const noteData = beatmap[nextNoteIndex];
      const noteEl = document.createElement('div');
      noteEl.className = 'note';
      lanes[noteData.lane].appendChild(noteEl);

      activeNotes.push({
        time: noteData.time,
        lane: noteData.lane,
        el: noteEl,
        hit: false
      });
      nextNoteIndex++;
    }

    // 노트 위치 업데이트 및 MISS 판정
    for (let i = activeNotes.length - 1; i >= 0; i--) {
      const note = activeNotes[i];
      const timeDiff = note.time - currentTime;
      const y = HIT_LINE_Y - (timeDiff * NOTE_SPEED);
      note.el.style.top = `${y}px`;

      if (timeDiff < -0.18) {
        note.el.remove();
        activeNotes.splice(i, 1);
        combo = 0;
        comboEl.innerText = combo;
        showJudgment('MISS', '#ff4757');
      }
    }
  }

  requestAnimationFrame(gameLoop);
}

// 키보드 입력 처리
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const pressedKey = e.key.toLowerCase();

  // 1. 키 설정 변경 중일 때
  if (changingLane !== null) {
    if (keyBindings.includes(pressedKey)) {
      alert('이미 다른 레인에 사용 중인 키입니다!');
      updateKeyLabels();
      changingLane = null;
      return;
    }
    keyBindings[changingLane] = pressedKey;
    localStorage.setItem('rhythmKeys', JSON.stringify(keyBindings));
    updateKeyLabels();
    changingLane = null;
    return;
  }

  // 2. 게임 키 입력 시
  const laneIndex = keyBindings.indexOf(pressedKey);
  if (laneIndex === -1) return;

  lanes[laneIndex].classList.add('active');
  keyBtns[laneIndex].classList.add('active');

  if (!isPlaying) return;

  // [녹화 모드]
  if (isRecording) {
    recordedNotes.push({
      time: Number(audio.currentTime.toFixed(3)),
      lane: laneIndex
    });
    showJudgment('REC ●', '#ff4757');
    return;
  }

  // [플레이 모드]
  checkHit(laneIndex);
});

window.addEventListener('keyup', (e) => {
  const laneIndex = keyBindings.indexOf(e.key.toLowerCase());
  if (laneIndex !== -1) {
    lanes[laneIndex].classList.remove('active');
    keyBtns[laneIndex].classList.remove('active');
  }
});

// 판정 로직
function checkHit(laneIndex) {
  const currentTime = audio.currentTime;
  const targetIndex = activeNotes.findIndex(n => n.lane === laneIndex && Math.abs(n.time - currentTime) <= 0.18);

  if (targetIndex !== -1) {
    const note = activeNotes[targetIndex];
    const diff = Math.abs(note.time - currentTime);

    note.el.remove();
    activeNotes.splice(targetIndex, 1);

    if (diff <= 0.07) {
      score += 100;
      combo++;
      showJudgment('PERFECT!', '#00ffcc');
    } else {
      score += 50;
      combo++;
      showJudgment('GOOD', '#ffd32a');
    }

    scoreEl.innerText = score;
    comboEl.innerText = combo;
  }
}

let judgmentTimer;
function showJudgment(text, color) {
  judgmentEl.innerText = text;
  judgmentEl.style.color = color;
  clearTimeout(judgmentTimer);
  judgmentTimer = setTimeout(() => {
    judgmentEl.innerText = '';
  }, 400);
}