# CMDS Bases

[🇬🇧 English](README.md) | 🇰🇷 한국어

옵시디언 Base에 새로운 보기를 더합니다. 노트를 그 노트가 다루는 것의 모양으로 그립니다. 책 노트는 실제 책등이 꽂힌 책장으로, 성경 노트는 성경 66권으로 보입니다. 책장은 웹에 올릴 수도 있습니다.

![책 노트 Base를 표에서 책장으로 바꾸는 화면](docs/table-to-shelf.webp)

## 들어 있는 것

| 부분 | 폴더 | 하는 일 |
|---|---|---|
| 클리퍼 템플릿 | `templates/` | 예스24 책 페이지를 속성으로 읽는 Obsidian Web Clipper 템플릿. 크기, 쪽수, 제본, 표지, 책등 사진까지 가져옵니다. 교보문고 템플릿은 참고용으로 함께 둡니다 |
| 옵시디언 플러그인 | `src/` | Base에 **책장**과 **성경 책장** 보기를 더하고, 책장을 웹에 올립니다 |
| 웹사이트 | `web/` | 올린 책장. 주제, 키워드, 추천인, 별점 등으로 거르고, 책을 꺼내 보고, 의견을 남깁니다 |
| 함께 쓰는 코드 | `core/` | 노트 읽기, 크기, 색, 거르기, 책등 모양 |
| 데이터베이스 | `supabase/` | 책장, 의견, 신고, 올리기 열쇠를 담은 SQL 한 벌 |

## 책장

책 노트를 실제 책등과 실제 크기(mm)로 꽂습니다.

![책장에서 책등을 누르면 책이 돌아 나오는 화면](docs/pull-out-a-book.webp)

- 노트에 책등 사진(`spine_url`)이 있으면 그 사진을 씁니다. 없으면 표지에서 고른 색에 제목을 얹습니다.
- 가로, 세로, 두께는 `bookWidth`, `bookHeight`, `bookThickness`(mm)에서 읽습니다. 책등 사진이 있으면 사진의 비율 그대로 그립니다. 서점에 적힌 두께는 어림한 값이 많기 때문입니다. 사진도 두께도 없으면 쪽수로 짐작하고, 짐작했다고 표시합니다.
- 책을 누르면 책등에서 표지로 돌며 나옵니다. 옆에 치수가 그려지고, 끌면 돌아갑니다.
- 정렬, 그룹, 필터는 Base의 것을 그대로 씁니다. 정렬을 정하지 않으면 주제, 저자, 키 순서로 꽂습니다.

| | |
|---|---|
| ![어두운 테마의 책장](docs/shelf-dark.jpg) 책등 사진의 비율 그대로 | ![책등 몇 권을 크게 본 화면](docs/shelf-close.jpg) 크기를 바꿔 가까이 보기 |
| ![주제별로 묶은 책장](docs/shelf-by-subject.jpg) 속성으로 묶기. 여기서는 주제별 | ![사진 없이 색 위에 제목을 얹은 고전들](docs/shelf-without-photos.jpg) 사진이 없으면 색 위에 제목을 얹고, 두께는 쪽수로 짐작 |

## 성경 책장

![성경 책장에서 장을 차례로 열어 보는 화면](docs/bible-shelf.webp)

성경 66권을 책등으로 꽂고, 가로줄 하나를 한 장으로 삼아 노트가 많은 장일수록 진하게 칠합니다. 어디를 오래 읽었고 어디를 아직 펴지 않았는지 한눈에 보입니다.

- 묵상이나 설교 노트에 흔히 쓰는 태그와 링크를 읽습니다. `#John3`, `#bible/John/3`, `#요한복음3`, `[[John 3]]`, `[[John 3#16]]`처럼 영어와 한국어 이름, 자주 쓰는 줄임말을 알아봅니다. 본문을 적은 속성(`Luke 1:46-56`, `창세기 1-3장`)을 보기 설정에서 고를 수도 있습니다.
- 장을 누르면 그 장의 노트가 나오고, 거기서 새 노트를 시작할 수 있습니다. 화살표로 책과 장 사이를 옮겨 다닙니다.
- Base에서 연도나 설교자로 묶으면 묶음마다 책장이 하나씩 나옵니다.
- 이 보기의 내용은 웹에 올라가지 않습니다. 웹에 올리기는 책장 보기의 책만 가져갑니다.
- **성경 책장 Base 만들기** 명령으로 시작할 Base를 만듭니다. 폴더나 태그 필터를 더해 공부한 노트만 세게 하세요.

| | |
|---|---|
| ![요한복음 3장의 노트](docs/bible-chapter.jpg) 한 장을 다룬 노트 | ![해마다 하나씩 나온 책장](docs/bible-years.jpg) 연도로 묶기 |
| ![밝은 테마의 성경 책장](docs/bible-light.jpg) 밝은 테마 | ![어두운 테마의 성경 책장](docs/bible-dark.jpg) 어두운 테마 |

화면의 성경 노트는 지어낸 예시입니다.

## 휴대폰에서

두 보기 모두 좁은 화면에 맞춰집니다. 아래 사진은 컴퓨터에서 옵시디언의 모바일 모드로 찍었습니다.

<img src="docs/phone-shelf.jpg" width="250" alt="휴대폰에서 본 책장"> <img src="docs/phone-book.jpg" width="250" alt="휴대폰에서 꺼내 본 책"> <img src="docs/phone-bible.jpg" width="250" alt="휴대폰에서 본 성경 책장">

## 웹에 올린 책장

![웹에 올린 책장에서 책 한 권을 연 화면](docs/web-book.jpg)

명령 하나로 책장을 [books.cmdspace.work](https://books.cmdspace.work)에 올립니다. 주제, 키워드, 표지 색깔로 거르고 다른 사람이 의견을 남길 수 있습니다.

## 플러그인 설치

[커뮤니티 페이지](https://community.obsidian.md/plugins/cmds-bases)에서 **Add to Obsidian**을 누르거나, 설정 → 커뮤니티 플러그인 → 탐색에서 "CMDS Bases"를 찾아 설치합니다. 직접 넣으려면 릴리스에서 `main.js`, `manifest.json`, `styles.css`를 받아 `.obsidian/plugins/cmds-bases/`에 넣고, **설치된 플러그인** 옆 새로고침 단추를 누른 뒤 켭니다. 켜기 전에는 이 보기들을 쓰는 Base에 `Unknown view type`이라고 나옵니다. 옵시디언 1.11.4 이상이 필요합니다.

## CMDS Bookshelf를 쓰고 있었다면

CMDS Bases는 CMDS Bookshelf의 다음 판입니다. 보기가 여럿이 되어 이름을 바꿨습니다. CMDS Bookshelf는 더 업데이트하지 않습니다.

1. CMDS Bases를 설치하고 켭니다. 처음 켤 때 CMDS Bookshelf에 저장된 설정을 가져오므로 올리기 열쇠를 다시 넣지 않아도 됩니다.
2. CMDS Bookshelf를 끄거나 지우고 옵시디언을 다시 시작합니다. 둘 다 켜 두면 같은 보기가 두 번 등록되었다는 알림이 나옵니다.

이미 만든 Base는 고치지 않아도 그대로 열립니다. 예전 명령에 걸어 둔 단축키는 다시 정해야 합니다.

## 볼트 밖으로 나가는 것

**이 책장을 웹에 올리기**를 실행하기 전에는 아무것도 나가지 않습니다. 올리면 제목, 저자, 출판사, 크기, 쪽수, 분류, 키워드, 태그, 읽은 상태, 별점, `myComment` 속성, 그림 주소가 나가고, 켜 두었다면 요약도 나갑니다. 노트 본문, 출판사 책소개, 목차, 책 속 문장은 보내지 않습니다. `private: true`인 노트는 건너뜁니다. 추천한 사람의 이름은 직접 켜야 나갑니다. 올리기 열쇠는 옵시디언의 비밀 저장소에 둡니다.

## 네트워크 사용과 계정

- **그림.** 책장 보기는 노트에 적힌 주소(`cover_url`, `spine_url`)에서 표지와 책등 그림을 불러옵니다. 보통 `image.yes24.com` 같은 서점 주소입니다. 처음 보는 그림은 색과 비율을 읽어 플러그인의 데이터 파일에 적어 둡니다.
- **올리기(선택).** **이 책장을 웹에 올리기** 명령만 밖으로 정보를 보내고, 설정에 적힌 웹사이트로만 보냅니다. 바꾸지 않으면 `https://books.cmdspace.work`입니다. 올리려면 그곳의 무료 계정(Google 로그인)과 내 페이지에서 만든 열쇠가 필요합니다. 책장을 보기만 할 때는 계정이 필요 없습니다. 웹사이트가 무엇을 얼마나 보관하는지는 [개인정보 안내](https://books.cmdspace.work/privacy)에 있습니다.
- 추적, 광고, 결제가 없습니다. 플러그인은 볼트 안의 노트를 읽고, 처음 켤 때 CMDS Bookshelf의 설정 파일이 있으면 그것도 읽습니다.

## 개발

```bash
npm install
npm test
npm run build
```

데이터베이스는 다른 서비스와 Supabase 프로젝트 하나를 나눠 쓰도록 만들었습니다. 표는 전용 스키마에 있고, 함수 이름은 모두 `bookshelf_`로 시작하고, `auth.users`에는 아무것도 달지 않습니다. 웹사이트는 실제 SQL을 이 컴퓨터 안의 Postgres에서 돌리는 Supabase 대역으로 시험합니다.

```bash
cd web
npm install
curl -s https://books.cmdspace.work/@yohan/shelf.json -o /tmp/shelf.json
node dev/fill.mjs /tmp/shelf-db /tmp/shelf.json
node dev/supabase-local.mjs 54399 /tmp/shelf-db
```

```bash
cd web
cp .env.example .env.local
npm run build
npm start
node dev/check.cjs
```

대역을 쓸 때는 `.env.local`에 `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399`와 `NEXT_PUBLIC_LOGIN=google,email`을 적습니다.

## 라이선스

코드는 [MIT](LICENSE)입니다. 책 표지와 책등 사진의 권리는 각 출판사에 있습니다. 이 저장소에는 화면 캡처 안에만 보이고, 플러그인과 웹사이트는 서점에서 불러옵니다.

Yohan Koo (CMDSPACE), https://cmdspace.work
