# PetStarWay · WASD + 방향키 통합 이동 시안

## 왜 기존에 방향키는 되는데 WASD가 안 됐을까?
웹 3D 서비스에서 **한글 입력기(IME)가 켜진 상태**일 때 키보드 이벤트를 `e.key`로만 체크하면 다음 문제가 생깁니다.

* 방향키: 한글/영문 상관없이 항상 `'ArrowUp'`, `'ArrowDown'`, `'ArrowLeft'`, `'ArrowRight'` 반환 → **정상 동작**
* WASD: 한글 자판에서는 `'w'` 대신 **`'ㅈ'`, `'ㅁ'`, `'ㄴ'`, `'ㅇ'`** 반환 → `e.key === 'w'` 조건에 안 걸려 **먹통 발생** (일본어/중국어 IME·CapsLock에서도 동일 이슈)

## 해결 방법 (`inputController.js`)
1. **`e.code` 물리 키 코드 사용**: `'KeyW'`, `'KeyA'`, `'KeyS'`, `'KeyD'`, `'ArrowUp'`, `'ArrowDown'`, `'ArrowLeft'`, `'ArrowRight'` 기준으로 판정 → **한글·영문·일본어·대만어 어떤 자판에서도 WASD + 방향키 100% 동시 동작**
2. **입력창 보호**: `<input>`, `<textarea>`(편지 작성·아이 이름 입력 등)에 포커스가 있을 때는 이동 자동 차단
3. **대각선 속도 정규화**: `W+D` 등 대각선 입력 시 1.414배 빨라지지 않게 정규화
4. **포커스 이탈 안전장치**: Alt+Tab 등으로 창에서 벗어날 때 눌린 키 상태 자동 초기화

## 월요일 실제 코드 수령 후 바로 적용하는 방법
`inputController.js`의 `UnifiedMoveController`를 프로젝트에 복사한 뒤, 기존 이동 루프에서 아래처럼 벡터만 받아 쓰면 됩니다.

```js
import { UnifiedMoveController } from './inputController.js';

const moveCtrl = new UnifiedMoveController();

// 매 프레임 update(dt) 내부:
const { x, y, magnitude } = moveCtrl.getMoveVector();
// x: 좌(-1) ~ 우(+1), y: 전진(-1) ~ 후진(+1)
```
