// 배경음악 켜기/끄기 (WU-06). 카드 로직(app.js)과 분리.
// 브라우저 자동 재생 정책상 사용자가 버튼을 눌러야 재생한다. preload="none" 이라 누르기 전에는 내려받지 않는다.
(function () {
  'use strict';

  var VOLUME = 0.2; // 낮게 깔리는 정도 (iOS Safari 는 볼륨 지정이 무시되고 기기 볼륨을 따름)

  var audio = document.getElementById('bgm');
  var btn = document.getElementById('bgm-toggle');
  if (!audio || !btn) return;

  audio.volume = VOLUME;

  function render(playing) {
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label', playing ? '배경음악 끄기' : '배경음악 켜기');
    btn.title = playing ? '배경음악 끄기' : '배경음악 켜기';
    btn.textContent = playing ? '🔊' : '🔈';
  }

  btn.addEventListener('click', function () {
    if (audio.paused) {
      var p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () { render(false); }); // 재생 실패(파일 없음 등) 시 꺼진 상태 유지
      }
    } else {
      audio.pause();
    }
  });

  audio.addEventListener('play', function () { render(true); });
  audio.addEventListener('pause', function () { render(false); });
  audio.addEventListener('error', function () { render(false); });

  render(false);
})();
