import { useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabase'

export default function App() {
  const [session, setSession] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('login')
  const [decks, setDecks] = useState([])
  const [deckName, setDeckName] = useState('')
  const [deckSize, setDeckSize] = useState('60')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) loadDecks()
  }, [session])

  async function loadDecks() {
    const { data, error } = await supabase
      .from('pokemon_decks')
      .select('id, deck_name, deck_size, deck_code, created_at')
      .order('created_at', { ascending: false })
    if (error) setMessage(`デッキ読み込みエラー：${error.message}`)
    else setDecks(data || [])
  }

  async function authenticate(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (result.error) setMessage(result.error.message)
    else if (mode === 'signup' && !result.data.session) {
      setMessage('確認メールを送信したよ。メール内のリンクを開いてからログインしてね。')
    }
  }

  async function createDeck(event) {
    event.preventDefault()
    if (!deckName.trim()) return setMessage('デッキ名を入力してね。')
    setBusy(true)
    setMessage('')
    const { error } = await supabase.from('pokemon_decks').insert({
      deck_name: deckName.trim(),
      deck_size: Number(deckSize),
    })
    setBusy(false)
    if (error) setMessage(`保存エラー：${error.message}`)
    else {
      setDeckName('')
      setMessage('デッキを保存したよ！')
      loadDecks()
    }
  }

  async function logout() {
    await supabase.auth.signOut()
    setDecks([])
  }

  if (!isSupabaseConfigured) {
    return <main className="shell"><header><div className="mark">P</div><div><p className="eyebrow">POKÉMON CARD GAME</p><h1>ポケカ デッキカメラ</h1></div></header>
      <section className="panel"><h2>Supabase接続設定が必要です</h2>
        <p>プロジェクトフォルダ内の <code>.env.example</code> を複製して <code>.env</code> に名前を変更し、SupabaseのProject URLとPublishable keyを入力してください。</p>
        <p className="muted">Publishable keyを使用してください。Secret keyやservice_role keyは絶対に入力しないでください。</p>
      </section></main>
  }

  return <main className="shell">
    <header><div className="mark">P</div><div><p className="eyebrow">POKÉMON CARD GAME</p><h1>ポケカ デッキカメラ</h1><p className="sub">写真からデッキを登録するための管理ツール</p></div></header>
    {!session ? <section className="panel auth">
      <h2>{mode === 'login' ? 'ログイン' : 'アカウント作成'}</h2>
      <p className="muted">デッキを保存するにはアカウントが必要です。</p>
      <form onSubmit={authenticate}>
        <label>メールアドレス<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>パスワード<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength="6" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        <button disabled={busy}>{busy ? '処理中…' : mode === 'login' ? 'ログイン' : 'アカウントを作成'}</button>
      </form>
      <button className="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage('') }}>
        {mode === 'login' ? '初めて使う方：アカウント作成' : 'ログイン画面に戻る'}
      </button>
      {message && <p className="notice">{message}</p>}
    </section> : <>
      <div className="toolbar"><span className="muted">{session.user.email}</span><button className="secondary" onClick={logout}>ログアウト</button></div>
      <section className="panel">
        <h2>新しいデッキを作成</h2>
        <form className="deck-form" onSubmit={createDeck}>
          <label>デッキ名<input value={deckName} onChange={e => setDeckName(e.target.value)} placeholder="例：ドラパルトex" maxLength="60" /></label>
          <label>デッキ枚数<select value={deckSize} onChange={e => setDeckSize(e.target.value)}><option value="60">60枚</option><option value="40">40枚</option></select></label>
          <button disabled={busy}>{busy ? '保存中…' : 'デッキを保存'}</button>
        </form>
        <p className="muted small">※現在はデッキの基本情報を保存する段階です。写真認識・カード登録機能は次の工程で追加します。</p>
        {message && <p className="notice">{message}</p>}
      </section>
      <section className="deck-section"><div className="section-title"><h2>保存したデッキ</h2><span className="count">{decks.length}件</span></div>
        {decks.length === 0 ? <div className="empty">まだデッキがありません。上のフォームから作成してね。</div> :
          <div className="deck-list">{decks.map(deck => <article className="deck-card" key={deck.id}>
            <div><strong>{deck.deck_name}</strong><p className="muted small">{new Date(deck.created_at).toLocaleString('ja-JP')}</p></div>
            <span className="size-pill">{deck.deck_size}枚</span>
            {deck.deck_code && <span className="code">コード：{deck.deck_code}</span>}
          </article>)}</div>}
      </section>
    </>}
    <footer>写真認識・公式デッキ登録機能は順次追加予定</footer>
  </main>
}
