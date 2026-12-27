# React + Vite

## 게시글 이미지 치수

`npm run dev`는 시작할 때 치수를 수집하고, 실행 중에도 `src/data/posts/`와 `public/`의 변경을 감지합니다. 새 이미지의 치수가 저장되면 Next.js가 개발 화면에 반영합니다.

`npm run build`는 `src/data/image-dimensions.json`에 없는 이미지의 치수를 먼저 수집합니다. 생성된 변경을 글과 함께 커밋하면 다음 CI 빌드에서도 저장된 치수를 재사용합니다. 같은 URL이나 파일 경로의 이미지를 교체했다면 `npm run images:sync -- --refresh`로 치수를 갱신합니다.

치수를 읽을 수 없는 이미지는 경고를 남기고 빌드를 계속합니다. 해당 본문 이미지에는 `aspectRatio` 또는 기본 비율 `8 / 5`를 적용하며, 다음 빌드에서 치수 수집을 다시 시도합니다.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
