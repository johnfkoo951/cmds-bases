export const metadata = { title: "개인정보 안내", alternates: { canonical: "/privacy" } };
export default function Page() {
	return (
		<main className="narrow prose">
			<h1>개인정보 안내</h1>
			<p>구경만 할 때는 아무것도 모으지 않습니다. 로그인하거나 책장을 올릴 때만 아래 정보를 보관합니다.</p>
			<h2>무엇을 보관하나</h2>
			<ul>
				<li>로그인: 이메일 주소. Google로 로그인하면 Google이 주는 이름과 사진 주소도 로그인 서버에 남습니다. 모두 다른 사람에게 보이지 않습니다.</li>
				<li>내 페이지: 직접 정한 이름, 책장 주소, 소개. 누구나 볼 수 있습니다.</li>
				<li>책장: 옵시디언에서 올린 책 정보. 누구나 볼 수 있습니다. 노트 본문은 올라가지 않습니다.</li>
				<li>의견과 별점: 누구나 볼 수 있습니다. 신고 내용은 운영자만 봅니다.</li>
			</ul>
			<h2>어디에 보관하나</h2>
			<p>계정과 책장은 Supabase의 서울 리전에, 웹사이트는 Vercel에 있습니다. 책 표지와 책등 그림은 서점 서버에서 바로 불러오므로 서점에 접속 기록이 남을 수 있습니다.</p>
			<h2>언제 지우나</h2>
			<p>내 페이지에서 탈퇴하면 이메일, 책장, 의견, 열쇠가 바로 지워집니다. 의견은 하나씩 지울 수도 있습니다.</p>
			<h2>운영</h2>
			<p>CMDSPACE의 구요한이 운영합니다. <a href="https://bio.cmdspace.work">연락처</a></p>
		</main>
	);
}
