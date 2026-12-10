import { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Baby, Bone, Brain, CalendarDays, ClipboardList, HeartPulse, Search, ScanFace, Stethoscope, UserRound, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '../components';
import { doctors } from '../data';
import '../hospital.css';

const departments = [
  { name: 'Cardiology', terms: 'heart vascular', icon: HeartPulse },
  { name: 'Dermatology', terms: 'skin hair nails', icon: ScanFace },
  { name: 'Pediatrics', terms: 'children child family', icon: Baby },
  { name: 'Orthopedics', terms: 'bone joint mobility', icon: Bone },
  { name: 'Neurology', terms: 'brain nerve', icon: Brain },
  { name: 'General Medicine', terms: 'primary everyday wellness', icon: Stethoscope },
];

const patientLinks = [
  { title: 'Find a doctor', detail: 'Explore our specialists', href: '#directory', icon: Search },
  { title: 'Book a visit', detail: 'Choose a doctor and time', to: '/patient/book', icon: CalendarDays },
  { title: 'My care records', detail: 'Prescriptions and visit notes', to: '/patient/prescriptions', icon: ClipboardList },
];

export default function Landing() {
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('');
  const section = useRef(null);
  const input = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setRevealed(true);
        observer.disconnect();
      }
    }, { threshold: 0.06 });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = doctors.filter(doctor => {
    const department = departments.find(item => item.name === doctor.specialty);
    const text = [doctor.name, doctor.specialty, doctor.title, department?.terms].join(' ').toLowerCase();
    return (!specialty || doctor.specialty === specialty) && words.every(word => text.includes(word));
  });
  const filtered = Boolean(specialty || words.length);
  function clearFilters() {
    setSearch('');
    setSpecialty('');
    input.current.focus();
  }

  return <div className="hospital">
    <a href="#directory" className="hp-skip">Skip to doctor search</a>
    <header className="hp-masthead hp-wrap">
      <Brand />
      <nav aria-label="Hospital navigation">
        <a href="#directory">Find a doctor</a>
        <Link to="/patient/book">Appointments</Link>
      </nav>
      <div className="hp-access">
        <Link to="/login/doctor">Doctor portal <ArrowUpRight size={15}/></Link>
        <Link className="hp-login" to="/login/patient"><UserRound size={16}/> Patient login</Link>
      </div>
    </header>
    <main>
      <section className="hp-cover hp-wrap" aria-labelledby="welcome-title">
        <div className="hp-scene">
          <picture><source media="(max-width: 540px)" srcSet="/media/consultation-mobile.webp"/><img className="hp-photo" src="/media/consultation.webp" fetchPriority="high" alt="A physician listening to a patient during a consultation."/></picture>
          <div className="hp-scrim"/>
          <div className="hp-story">
            <h1 id="welcome-title">Care starts<br/>with <em>listening.</em></h1>
            <p>Find the right specialist, plan your visit, and stay connected with your care team.</p>
            <a className="hp-cta" href="#directory">Find your specialist <ArrowDownRight size={19}/></a>
          </div>
        </div>
      </section>
      <nav aria-label="Patient services" className="hp-shortcuts hp-wrap">
        {patientLinks.map(({title, detail, icon: Icon, href, to}, index) => {
          const content = <><span className={`hp-service-icon tone-${index}`}><Icon size={23} strokeWidth={1.7}/></span><span className="hp-service-text"><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight className="hp-corner" size={19}/></>;
          return href ? <a key={title} href={href}>{content}</a> : <Link key={title} to={to}>{content}</Link>;
        })}
      </nav>
      <section id="directory" ref={section} className={`hp-directory${revealed ? ' entered' : ''}`} aria-labelledby="directory-title">
        <div className="hp-wrap">
          <div className="hp-dir-head">
            <div><h2 id="directory-title">Specialist directory</h2><p>Browse by specialty or search for a doctor.</p></div>
            <label className="hp-search"><Search size={20}/><input ref={input} aria-label="Search doctors or specialties" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name or specialty"/>{search && <button aria-label="Clear search" onClick={() => {setSearch(''); input.current.focus();}}><X size={17}/></button>}</label>
          </div>
          <div className="hp-filters" role="group" aria-label="Filter doctors by specialty">
            <button aria-pressed={!specialty} onClick={() => setSpecialty('')}>All specialties</button>
            {departments.map(({name}) => <button key={name} aria-pressed={specialty === name} onClick={() => setSpecialty(name)}>{name}</button>)}
          </div>
          <p className="hp-count" aria-live="polite">{results.length} {results.length === 1 ? 'doctor' : 'doctors'}{filtered ? ' found' : ''}</p>
          <div className="hp-doctors">{results.map(doctor => {
            const Icon = departments.find(item => item.name === doctor.specialty)?.icon || Stethoscope;
            return <article className="hp-doctor" key={doctor.id}>
              <div className="hp-doc-top"><span className="hp-department"><Icon size={17}/> {doctor.specialty}</span></div>
              <h3>{doctor.name}</h3><p>{doctor.title}</p>
              <div className="hp-doc-bottom"><span><CalendarDays size={15}/> {doctor.days}</span><Link aria-label={`Book a visit with ${doctor.name}`} to={`/patient/book?doctor=${doctor.id}`}>Book visit <ArrowRight size={15}/></Link></div>
            </article>;
          })}</div>
          {!results.length && <div className="hp-empty"><Search size={24}/><h3>No matching specialists</h3><p>Try another name or specialty.</p><button onClick={clearFilters}>Clear filters</button></div>}
        </div>
      </section>
    </main>
    <footer className="hp-footer hp-wrap"><Brand/><span>Fictional clinic · Portfolio demo</span><Link to="/login/doctor">Doctor portal <ArrowUpRight size={14}/></Link></footer>
  </div>;
}
