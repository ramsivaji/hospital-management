import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Brand, Button } from '../components';
import { doctors } from '../data';
import { useStore } from '../store';
import '../portal-refresh.css';

const patientAccount = { email: 'patient@demo.com', password: 'patient123' };
const doctorAccounts = doctors.map(({ id, name, loginEmail, specialty }) => ({
  id, name, email: loginEmail, password: 'doctor123', specialty,
}));

function returnPath(role, from) {
  const home = `/${role}`;
  return typeof from === 'string' && (from === home || from.startsWith(home + '/') || from.startsWith(home + '?')) ? from : home;
}

export default function AuthPage() {
  const { role } = useParams();
  const isDoctor = role === 'doctor';
  const { session, save } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = returnPath(role, location.state?.from);
  const [doctorId, setDoctorId] = useState(doctorAccounts[0].id);
  const demoAccount = isDoctor ? doctorAccounts.find((account) => account.id === doctorId) : patientAccount;
  const [email, setEmail] = useState(demoAccount.email);
  const [password, setPassword] = useState(demoAccount.password);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const account = role === 'doctor' ? doctorAccounts[0] : patientAccount;
    setDoctorId(doctorAccounts[0].id);
    setEmail(account.email);
    setPassword(account.password);
    setShowPassword(false);
  }, [role]);

  if (!['patient', 'doctor'].includes(role)) return <Navigate to="/" replace />;
  if (session?.role === role) return <Navigate to={destination} replace />;

  function chooseDoctor(event) {
    const account = doctorAccounts.find((doctor) => doctor.id === event.target.value);
    setDoctorId(account.id);
    setEmail(account.email);
    setPassword(account.password);
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      if (await save('login', { role, email: email.trim(), password })) navigate(destination, { replace: true });
    } finally {
      setPending(false);
    }
  }

  return <div className="auth-page">
    <main className="auth-left">
      <header className="auth-nav"><Brand/><Link to="/" className="back-home"><ArrowLeft size={16}/> Home</Link></header>
      <div className="auth-center">
        <h1>{isDoctor ? 'Doctor sign in' : 'Patient sign in'}</h1>
        <p>{isDoctor ? 'Review your schedule and update your patients’ care plans.' : 'Book a visit, check your prescriptions, and see what comes next.'}</p>
        <form className="auth-form" onSubmit={submit} aria-busy={pending}>
          {isDoctor && <label>Doctor account<select value={doctorId} onChange={chooseDoctor}>
            {doctorAccounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.specialty}</option>)}
          </select></label>}
          <label>Email address<span className="input-wrap"><Mail size={17}/>
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required/>
          </span></label>
          <label>Password<span className="input-wrap"><LockKeyhole size={17}/>
            <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required/>
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}
            </button>
          </span></label>
          <Button type="submit" className="auth-submit" disabled={pending}>
            {pending ? <>Signing in <LoaderCircle size={17} className="auth-spinner"/></> : <>Continue to {isDoctor ? 'doctor' : 'patient'} portal <ArrowRight size={17}/></>}
          </Button>
        </form>
        <details className="auth-demo-details"><summary>Demo account details</summary>
          <dl><dt>Email</dt><dd>{demoAccount.email}</dd><dt>Password</dt><dd>{demoAccount.password}</dd></dl>
        </details>
        <div className="switch-role">{isDoctor ? 'Here as a patient?' : 'Here as a clinician?'} <Link to={`/login/${isDoctor ? 'patient' : 'doctor'}`}>{isDoctor ? 'Patient login' : 'Doctor login'} <ArrowRight size={14}/></Link></div>
      </div>
      <footer className="auth-footer">Fictional clinic demo. Use sample information only.</footer>
    </main>
    <aside className="auth-art" aria-hidden="true"><div className="auth-photo"/></aside>
  </div>;
}
