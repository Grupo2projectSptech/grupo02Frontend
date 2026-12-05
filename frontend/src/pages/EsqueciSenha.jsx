import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Mail, Lock, KeyRound, ShieldCheck, AlertCircle, CheckCircle2, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { senhaService } from '../services/senhaService';
import icone from '../assets/images/icone_outlet.png';
import '../index.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_RE = /^(?=.*[A-Za-z])(?=.*\d).+$/; // mesma regra do cadastro no backend
const INTERVALO_REENVIO = 60;

const PASSOS = ['E-mail', 'Código', 'Nova senha'];

export default function EsqueciSenha() {
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();

  const [passo, setPasso] = useState(0);
  const [email, setEmail] = useState('');
  const [digitos, setDigitos] = useState(Array(6).fill(''));
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [espera, setEspera] = useState(0);
  const refs = useRef([]);

  const codigo = digitos.join('');

  // contagem regressiva do "reenviar código"
  useEffect(() => {
    if (espera <= 0) return undefined;
    const t = setTimeout(() => setEspera(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  useEffect(() => {
    if (passo === 1) refs.current[0]?.focus();
  }, [passo]);

  const limpar = () => { setErro(''); setInfo(''); };

  // ── Passo 1: pedir código ──────────────────────────────────────────────────
  const enviarCodigo = async (e) => {
    e?.preventDefault();
    limpar();
    if (!EMAIL_RE.test(email.trim())) { setErro('Informe um e-mail válido'); return; }
    try {
      setLoading(true);
      const r = await senhaService.solicitarCodigo(email.trim());
      setInfo(r.message);
      setDigitos(Array(6).fill(''));
      setEspera(INTERVALO_REENVIO);
      setPasso(1);
    } catch (err) {
      setErro(err.message);
      if (err.status === 429 && passo === 0) setPasso(1); // já existe um código enviado há pouco
    } finally {
      setLoading(false);
    }
  };

  // ── Passo 2: digitar código ────────────────────────────────────────────────
  const setDigito = (i, valor) => {
    const v = valor.replace(/\D/g, '');
    if (v.length > 1) { colar(v, i); return; }
    const novo = [...digitos];
    novo[i] = v;
    setDigitos(novo);
    setErro('');
    if (v && i < 5) refs.current[i + 1]?.focus();
  };

  const colar = (texto, inicio = 0) => {
    const nums = texto.replace(/\D/g, '').slice(0, 6 - inicio).split('');
    const novo = [...digitos];
    nums.forEach((n, k) => { novo[inicio + k] = n; });
    setDigitos(novo);
    refs.current[Math.min(inicio + nums.length, 5)]?.focus();
  };

  const teclaDigito = (i, e) => {
    if (e.key === 'Backspace' && !digitos[i] && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
  };

  const conferirCodigo = async (e) => {
    e.preventDefault();
    limpar();
    if (codigo.length !== 6) { setErro('Digite os 6 dígitos do código'); return; }
    try {
      setLoading(true);
      await senhaService.validarCodigo(email.trim(), codigo);
      setPasso(2);
    } catch (err) {
      setErro(err.message);
      if (err.status === 429) setDigitos(Array(6).fill('')); // código descartado: pedir outro
    } finally {
      setLoading(false);
    }
  };

  // ── Passo 3: nova senha ────────────────────────────────────────────────────
  const redefinir = async (e) => {
    e.preventDefault();
    limpar();
    if (senha.length < 8 || senha.length > 72) { setErro('A senha deve ter entre 8 e 72 caracteres'); return; }
    if (!SENHA_RE.test(senha)) { setErro('A senha deve conter letras e números'); return; }
    if (senha !== confirmacao) { setErro('As senhas não conferem'); return; }
    try {
      setLoading(true);
      const r = await senhaService.redefinir(email.trim(), codigo, senha);
      toast.success(r.message || 'Senha alterada com sucesso');
      navigate('/login', { replace: true });
    } catch (err) {
      setErro(err.message);
      if (err.status === 400 && /código/i.test(err.message)) { setPasso(1); setDigitos(Array(6).fill('')); }
    } finally {
      setLoading(false);
    }
  };

  const forca = (() => {
    let p = 0;
    if (senha.length >= 8) p++;
    if (/[A-Za-z]/.test(senha) && /\d/.test(senha)) p++;
    if (/[A-Z]/.test(senha) && /[a-z]/.test(senha)) p++;
    if (/[^A-Za-z0-9]/.test(senha) || senha.length >= 12) p++;
    return p;
  })();
  const forcaCor = ['var(--danger)', 'var(--danger)', 'var(--warning)', 'var(--success)', 'var(--success)'][forca];
  const forcaTxt = ['Muito fraca', 'Fraca', 'Média', 'Forte', 'Muito forte'][forca];

  return (
    <div className="login-page">
      {/* ESQUERDA: mesma marca da tela de login */}
      <div className="login-left">
        <div className="login-brand">
          <div className="login-brand-icon">
            <img src={icone} alt="Logo Outlet Party" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <h1>Outlet<br /><span>Party</span></h1>
            <p>Recupere o acesso à sua conta em três passos. O código chega no seu e-mail e vale por 15 minutos.</p>
          </div>
          <div className="login-features">
            {[
              { icon: <Mail size={15} />,        label: 'Código enviado por e-mail',  color: 'var(--primary-dim)', c: 'var(--primary)' },
              { icon: <KeyRound size={15} />,    label: 'Uso único, expira sozinho',  color: 'var(--info-dim)',    c: 'var(--info)'    },
              { icon: <ShieldCheck size={15} />, label: 'Aviso quando a senha mudar', color: 'var(--success-dim)', c: 'var(--success)' },
            ].map(({ icon, label, color, c }) => (
              <div key={label} className="login-feature">
                <div className="login-feature-icon" style={{ background: color, color: c }}>{icon}</div>
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DIREITA: formulário */}
      <div className="login-right" style={{ position: 'relative' }}>
        <div style={{ position: 'absolute', top: 20, right: 45 }}>
          <button className="theme-toggle" onClick={toggle} type="button">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>

        <button type="button" className="recuperar-voltar" onClick={() => navigate('/login')}>
          <ArrowLeft size={15} /> Voltar para o login
        </button>

        <p className="login-form-title">Esqueci minha senha</p>

        <div className="recuperar-passos">
          {PASSOS.map((nome, i) => (
            <div key={nome} className={`recuperar-passo${i === passo ? ' ativo' : ''}${i < passo ? ' feito' : ''}`}>
              <span className="recuperar-passo-num">{i < passo ? '✓' : i + 1}</span>
              <span>{nome}</span>
            </div>
          ))}
        </div>

        {erro && (
          <div className="alert alert-error"><AlertCircle size={16} />{erro}</div>
        )}
        {info && !erro && (
          <div className="alert alert-success"><CheckCircle2 size={16} />{info}</div>
        )}

        {passo === 0 && (
          <form onSubmit={enviarCodigo}>
            <p className="login-form-sub">Informe o e-mail da sua conta. Vamos enviar um código de 6 dígitos.</p>
            <div className="login-input-wrap">
              <Mail size={16} className="login-input-ico" />
              <input
                className="login-input"
                type="email"
                placeholder="E-mail"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={e => { setEmail(e.target.value); limpar(); }}
              />
            </div>
            <button className="login-btn" type="submit" disabled={loading}>
              {loading ? 'Enviando...' : 'Enviar código →'}
            </button>
          </form>
        )}

        {passo === 1 && (
          <form onSubmit={conferirCodigo}>
            <p className="login-form-sub">
              Digite o código enviado para <strong className="recuperar-email">{email.trim()}</strong>.
            </p>
            <div className="codigo-inputs" onPaste={e => { e.preventDefault(); colar(e.clipboardData.getData('text')); }}>
              {digitos.map((d, i) => (
                <input
                  key={i}
                  ref={el => { refs.current[i] = el; }}
                  className="codigo-input"
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  value={d}
                  aria-label={`Dígito ${i + 1}`}
                  onChange={e => setDigito(i, e.target.value)}
                  onKeyDown={e => teclaDigito(i, e)}
                />
              ))}
            </div>
            <button className="login-btn" type="submit" disabled={loading || codigo.length !== 6}>
              {loading ? 'Conferindo...' : 'Continuar →'}
            </button>
            <div className="recuperar-links">
              <button type="button" disabled={espera > 0 || loading} onClick={enviarCodigo}>
                {espera > 0 ? `Reenviar código em ${espera}s` : 'Reenviar código'}
              </button>
              <button type="button" onClick={() => { limpar(); setPasso(0); }}>Trocar e-mail</button>
            </div>
          </form>
        )}

        {passo === 2 && (
          <form onSubmit={redefinir}>
            <p className="login-form-sub">Crie uma nova senha com pelo menos 8 caracteres, letras e números.</p>
            <div className="login-input-wrap">
              <Lock size={16} className="login-input-ico" />
              <input
                className="login-input"
                type={mostrarSenha ? 'text' : 'password'}
                placeholder="Nova senha"
                autoComplete="new-password"
                autoFocus
                value={senha}
                onChange={e => { setSenha(e.target.value); limpar(); }}
                style={{ paddingRight: 42 }}
              />
              <button type="button" className="recuperar-olho" onClick={() => setMostrarSenha(s => !s)}
                      aria-label={mostrarSenha ? 'Esconder senha' : 'Mostrar senha'}>
                {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {senha && (
              <div className="senha-forca">
                <div className="senha-forca-barra">
                  {[0, 1, 2, 3].map(i => (
                    <span key={i} style={{ background: i < forca ? forcaCor : 'var(--border)' }} />
                  ))}
                </div>
                <span style={{ color: forcaCor }}>{forcaTxt}</span>
              </div>
            )}
            <div className="login-input-wrap">
              <Lock size={16} className="login-input-ico" />
              <input
                className={`login-input${confirmacao && confirmacao !== senha ? ' error' : ''}`}
                type={mostrarSenha ? 'text' : 'password'}
                placeholder="Confirme a nova senha"
                autoComplete="new-password"
                value={confirmacao}
                onChange={e => { setConfirmacao(e.target.value); limpar(); }}
              />
              {confirmacao && confirmacao !== senha && <div className="field-error">As senhas não conferem</div>}
            </div>
            <button className="login-btn" type="submit" disabled={loading}>
              {loading ? 'Salvando...' : 'Redefinir senha →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
