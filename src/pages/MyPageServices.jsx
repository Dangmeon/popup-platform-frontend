import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import PopqIcon from '../components/common/PopqIcon.jsx'
import { getMyCoupons } from '../api/mypageApi.js'
import Wishlist from './Wishlist.jsx'
import MyOrders from './MyOrders.jsx'
import QnaCenter from '../components/common/QnaCenter.jsx'
import { MyPageFrame } from './MyPageHome.jsx'
import { readRecentPopups, writeRecentPopups } from '../utils/recentPopups.js'
import '../styles/MyPageServices.css'

const faqItems = [
  {category:'예약·웨이팅',question:'예약과 현장 웨이팅은 어떻게 다른가요?',answer:'방문 예약은 날짜·회차·인원을 미리 선택하는 방식이고, 현장 웨이팅은 전화번호와 인원을 입력해 대기번호를 받는 방식입니다.'},
  {category:'예약·웨이팅',question:'현장 웨이팅은 언제 열리나요?',answer:'현장 웨이팅은 오후 3시부터 접수할 수 있어요. 현장 상황에 따라 접수가 마감되거나 일시 중단될 수 있습니다.'},
  {category:'주문·배송',question:'장바구니에 담으면 재고가 확보되나요?',answer:'장바구니에 담는 것만으로 재고를 확보하거나 차감하지 않습니다. 주문 시점에 판매 상태와 재고를 다시 확인해야 합니다.'},
]

const headings = {
  orders:'내 주문·배송',
  coupons:'쿠폰함',
  favorites:'찜 목록',
  recent:'최근 본 목록',
  faq:'자주 묻는 질문',
  inquiries:'내 문의',
}
// 마이페이지 서비스 화면
export default function MyPageServices({ section }) {
  const app = useApp()
  const owner = app.currentUser?.username || app.currentUser?.email || 'guest'
  return <MyPageFrame><ServiceContent key={`${owner}:${section}`} section={section} /></MyPageFrame>
}
function ServiceContent({section}) {
  return <div className="ms-page"><header className="ms-heading"><h2>{headings[section]}</h2></header>
    {section==='orders'&&<MyOrders />}{section==='coupons'&&<Coupons />}{section==='favorites'&&<Wishlist />}{section==='recent'&&<Recent />}{section==='faq'&&<Faq />}{section==='inquiries'&&<Inquiries />}
  </div>
}
function Filter({items,value,onChange,label}) {
  return <div className="ms-filters" aria-label={label}>{items.map(([key,text])=><button type="button" key={key} aria-pressed={value===key} onClick={()=>onChange(key)}>{text}</button>)}</div>
}
function Empty({text}) {return <div className="ms-empty"><PopqIcon name="bag" size={30}/><p>{text}</p></div>}
// 쿠폰함 화면
function Coupons() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    getMyCoupons(controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setResult({ status: 'ready', rows, fetchedAt: Date.now() })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      })
    return () => controller.abort()
  }, [attempt])

  if (result.status === 'loading') return <p role="status">쿠폰을 불러오는 중입니다.</p>
  if (result.status === 'error') {
    return <div>
      <p role="alert">쿠폰을 불러오지 못했습니다.</p>
      <button type="button" className="ms-action" onClick={() => {
        setResult({ status: 'loading' })
        setAttempt(previous => previous + 1)
      }}>다시 불러오기</button>
    </div>
  }
  if (!result.rows.length) return <Empty text="쿠폰이 없습니다." />

  return <div className="ms-coupons">
    {result.rows.map(coupon => {
      const used = coupon.used ?? coupon.isUsed
      const expired = new Date(coupon.expiredAt).getTime() <= result.fetchedAt
      return <article key={coupon.userCouponId} className="ms-order">
        <header><h3>{coupon.name}</h3><strong>{used ? '사용 완료' : expired ? '기간 만료' : '사용 가능'}</strong></header>
        <div className="ms-coupon-amount">{coupon.discountAmount.toLocaleString('ko-KR')}원 할인</div>
        <footer>유효기간 <time dateTime={coupon.expiredAt}>{coupon.expiredAt.replace('T', ' ').slice(0, 16)}</time>까지</footer>
      </article>
    })}
  </div>
}

// 최근 본 팝업 화면
function Recent() {
  const { currentUser } = useApp()
  const owner = currentUser?.username || currentUser?.email
  const [rows, setRows] = useState(() => readRecentPopups(owner))

  function updateRows(nextRows) {
    setRows(nextRows)
    writeRecentPopups(owner, nextRows)
  }
  return <><div className="ms-list-toolbar"><span>팝업 {rows.length}개</span><button type="button" disabled={!rows.length} onClick={()=>{if(window.confirm('목록을 모두 비울까요?'))updateRows([])}}>목록 비우기</button></div><div className="ms-recent">{rows.map(row=><article key={row.id}><Link to={`/popups/${row.id}`}>{row.poster && <img src={row.poster} alt=""/>}<div><small>{row.category||'팝업스토어'}</small><h3>{row.title}</h3><p>{row.location}</p><span>{row.period}</span></div></Link><button type="button" aria-label={`${row.title} 목록에서 삭제`} onClick={()=>updateRows(rows.filter(item=>item.id!==row.id))}>×</button></article>)}</div>{!rows.length&&<Empty text="최근 본 팝업이 없습니다."/>}</>
}
// 자주 묻는 질문 화면
function Faq() {
  const [category,setCategory]=useState('all'),[query,setQuery]=useState('')
  const rows=faqItems.filter(row=>(category==='all'||row.category===category)&&`${row.question} ${row.answer}`.includes(query.trim()))
  return <><label className="ms-search"><PopqIcon name="search" size={20}/><input type="search" placeholder="궁금한 내용을 검색해 보세요" aria-label="FAQ 검색" value={query} onChange={e=>setQuery(e.target.value)}/></label><Filter label="FAQ 종류" items={ [['all','전체'],['예약·웨이팅','예약·웨이팅'],['주문·배송','주문·배송']] } value={category} onChange={setCategory}/><div className="ms-faq">{rows.map(row=><details key={row.question}><summary><span>{row.category}</span><strong>{row.question}</strong><b>+</b></summary><p>{row.answer}</p></details>)}</div>{!rows.length&&<Empty text="검색 결과가 없어요."/>}<div className="ms-help"><div><strong>찾는 답변이 없나요?</strong><p>내 문의에서 확인해 보세요.</p></div><Link to="/mypage/inquiries">내 문의 보기 →</Link></div></>
}
// 내 문의 화면
function Inquiries() { return <QnaCenter /> }
