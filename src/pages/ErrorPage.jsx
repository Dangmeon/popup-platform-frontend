import '../styles/ErrorPage.css'

export default function ErrorPage(){
  return (
    <div className="container empty-state error-page">
      <img src="/mascot-error.png" alt="놀란 너구리" className="error-mascot error-mascot-shake" />
      <h2 className="error-title">앗, 문제가 생겼어요</h2>
      <p className="card-sub">일시적인 오류예요. 새로고침하거나 잠시 후 다시 시도해주세요.</p>
      <div style={{ display:'flex', gap:10, justifyContent:'center', marginTop:20 }}>
        <button className="btn btn-outline" onClick={()=>window.location.reload()}>새로고침</button>
        {/* 페이지를 새로 불러와야 ErrorBoundary의 오류 상태가 풀려서 Link 대신 a 태그를 쓴다 */}
        <a href="/" className="btn btn-primary">홈으로 돌아가기</a>
      </div>
    </div>
  )
}