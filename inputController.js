/**
 * PetStarWay 통합 이동 입력 컨트롤러 (WASD + 방향키 + 한글 IME 대응 + 가상 조이스틱)
 *
 * 핵심 해결 포인트:
 * 1. e.key 대신 물리 키 코드(e.code: KeyW/KeyA/KeyS/KeyD, ArrowUp/Down/Left/Right)를 사용해
 *    한글 자판(ㅈ/ㅁ/ㄴ/ㅇ), 대문자(CapsLock), 다국어 IME 상태에서도 WASD가 100% 동작합니다.
 * 2. 입력창(input/textarea/contentEditable)에 포커스 중일 때는 이동을 자동 차단합니다.
 * 3. 대각선 입력(예: W+D) 시 이동 벡터를 정규화해 1.414배 빨라지는 현상을 방지합니다.
 * 4. 창 포커스 이탈(Alt+Tab 등) 시 눌린 키를 즉시 초기화해 무한 이동 버그를 막습니다.
 */
export class UnifiedMoveController {
  constructor(options = {}) {
    this.onInputChange = options.onInputChange || null;
    this.pressedCodes = new Set();
    this.joystickVector = { x: 0, y: 0 };
    this.lastRawKey = '';
    this.lastCode = '';
    this.isTypingBlocked = false;

    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleKeyUp = this._handleKeyUp.bind(this);
    this._handleWindowBlur = this._handleWindowBlur.bind(this);
    this._handleVisibilityChange = this._handleVisibilityChange.bind(this);

    window.addEventListener('keydown', this._handleKeyDown, { passive: false });
    window.addEventListener('keyup', this._handleKeyUp);
    window.addEventListener('blur', this._handleWindowBlur);
    document.addEventListener('visibilitychange', this._handleVisibilityChange);
  }

  static MOVE_CODES = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);

  _isEditableTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      Boolean(target.isContentEditable)
    );
  }

  _handleKeyDown(e) {
    if (this._isEditableTarget(e.target)) {
      this.isTypingBlocked = true;
      this.pressedCodes.clear();
      this._emitChange();
      return;
    }

    this.isTypingBlocked = false;

    // e.code 우선 사용 (한글 IME 'ㅈㅁㄴㅇ' 상태에서도 KeyW/A/S/D로 정확히 인식)
    let code = e.code;

    // 구형 브라우저/특수 키보드 폴백
    if (!UnifiedMoveController.MOVE_CODES.has(code)) {
      const keyLower = (e.key || '').toLowerCase();
      const fallbackMap = {
        w: 'KeyW', 'ㅈ': 'KeyW',
        a: 'KeyA', 'ㅁ': 'KeyA',
        s: 'KeyS', 'ㄴ': 'KeyS',
        d: 'KeyD', 'ㅇ': 'KeyD',
        arrowup: 'ArrowUp',
        arrowdown: 'ArrowDown',
        arrowleft: 'ArrowLeft',
        arrowright: 'ArrowRight',
      };
      code = fallbackMap[keyLower] || '';
    }

    if (!UnifiedMoveController.MOVE_CODES.has(code)) return;

    // 방향키로 페이지 스크롤되는 현상 방지
    if (code.startsWith('Arrow')) {
      e.preventDefault();
    }

    this.lastRawKey = e.key;
    this.lastCode = code;
    this.pressedCodes.add(code);
    this._emitChange();
  }

  _handleKeyUp(e) {
    let code = e.code;
    if (!UnifiedMoveController.MOVE_CODES.has(code)) {
      const keyLower = (e.key || '').toLowerCase();
      const fallbackMap = {
        w: 'KeyW', 'ㅈ': 'KeyW',
        a: 'KeyA', 'ㅁ': 'KeyA',
        s: 'KeyS', 'ㄴ': 'KeyS',
        d: 'KeyD', 'ㅇ': 'KeyD',
        arrowup: 'ArrowUp',
        arrowdown: 'ArrowDown',
        arrowleft: 'ArrowLeft',
        arrowright: 'ArrowRight',
      };
      code = fallbackMap[keyLower] || '';
    }

    if (this.pressedCodes.delete(code)) {
      this._emitChange();
    }
  }

  _handleWindowBlur() {
    this.pressedCodes.clear();
    this.joystickVector = { x: 0, y: 0 };
    this._emitChange();
  }

  _handleVisibilityChange() {
    if (document.hidden) {
      this._handleWindowBlur();
    }
  }

  setJoystick(x, y) {
    this.joystickVector.x = Math.max(-1, Math.min(1, x));
    this.joystickVector.y = Math.max(-1, Math.min(1, y));
    this._emitChange();
  }

  /**
   * 정규화된 2D 이동 벡터 반환
   * x: -1(좌) ~ +1(우)
   * y: -1(전진/위) ~ +1(후진/아래)
   */
  getMoveVector() {
    const up = this.pressedCodes.has('KeyW') || this.pressedCodes.has('ArrowUp');
    const down = this.pressedCodes.has('KeyS') || this.pressedCodes.has('ArrowDown');
    const left = this.pressedCodes.has('KeyA') || this.pressedCodes.has('ArrowLeft');
    const right = this.pressedCodes.has('KeyD') || this.pressedCodes.has('ArrowRight');

    let x = (right ? 1 : 0) - (left ? 1 : 0) + this.joystickVector.x;
    let y = (down ? 1 : 0) - (up ? 1 : 0) + this.joystickVector.y;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, magnitude: Math.min(1, len) };
  }

  getActiveSource() {
    const hasWASD =
      this.pressedCodes.has('KeyW') ||
      this.pressedCodes.has('KeyA') ||
      this.pressedCodes.has('KeyS') ||
      this.pressedCodes.has('KeyD');
    const hasArrows =
      this.pressedCodes.has('ArrowUp') ||
      this.pressedCodes.has('ArrowDown') ||
      this.pressedCodes.has('ArrowLeft') ||
      this.pressedCodes.has('ArrowRight');
    const hasJoy = Math.hypot(this.joystickVector.x, this.joystickVector.y) > 0.08;

    const sources = [];
    if (hasWASD) sources.push('WASD');
    if (hasArrows) sources.push('방향키');
    if (hasJoy) sources.push('조이스틱');
    return sources.length ? sources.join(' + ') : '대기 중';
  }

  _emitChange() {
    if (typeof this.onInputChange === 'function') {
      this.onInputChange({
        pressedCodes: new Set(this.pressedCodes),
        vector: this.getMoveVector(),
        source: this.getActiveSource(),
        lastRawKey: this.lastRawKey,
        lastCode: this.lastCode,
        isTypingBlocked: this.isTypingBlocked,
      });
    }
  }

  destroy() {
    window.removeEventListener('keydown', this._handleKeyDown);
    window.removeEventListener('keyup', this._handleKeyUp);
    window.removeEventListener('blur', this._handleWindowBlur);
    document.removeEventListener('visibilitychange', this._handleVisibilityChange);
  }
}
