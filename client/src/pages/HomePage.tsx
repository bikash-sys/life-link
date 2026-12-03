import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Droplet,
  FileSpreadsheet,
  HeartPulse,
  MapPin,
  Pill,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MedicalNotice } from '../components/common/MedicalNotice';
import './HomePage.css';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const HomePage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const signedIn = isAuthenticated && !!user;

  // Signed-in users go straight to the tools; visitors are sent to sign in first
  const findBloodLink = signedIn ? '/availability/blood' : '/login';
  const findMedicineLink = signedIn ? '/availability/medicine' : '/login';

  return (
    <div className="home-page">
      {/* Top bar */}
      <header className="home-topbar">
        <Link to="/" className="home-brand" aria-label="LifeLink home">
          <span className="home-brand-icon">
            <Activity size={20} />
          </span>
          <span>
            <span className="home-brand-name">LifeLink</span>
            <span className="home-brand-tag">Health Network</span>
          </span>
        </Link>
        <nav className="home-topbar-links" aria-label="Home navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#for-hospitals">For hospitals</a>
          {signedIn ? (
            <Link to="/dashboard" className="home-btn home-btn-primary home-btn-sm">
              Open dashboard <ArrowRight size={15} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="home-link-strong">Sign in</Link>
              <Link to="/register" className="home-btn home-btn-primary home-btn-sm">
                Get started <ArrowRight size={15} />
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="home-main">
        {/* Hero */}
        <section className="home-hero">
          <div className="home-hero-text">
            <span className="home-eyebrow">
              <HeartPulse size={15} /> Community blood &amp; essential medicine network
            </span>
            <h1 className="home-title">
              Be the link that <span className="home-title-accent">saves a life.</span>
            </h1>
            <p className="home-lead">
              In an emergency, every minute matters. LifeLink shows which nearby hospitals, blood banks
              and pharmacies have the blood or medicine you need, and lets you request it in a few taps.
            </p>
            <div className="home-cta-row">
              <Link to={findBloodLink} className="home-btn home-btn-primary">
                <Droplet size={17} /> Find blood now
              </Link>
              <Link to={findMedicineLink} className="home-btn home-btn-secondary">
                <Pill size={17} /> Find medicine
              </Link>
            </div>
            <p className="home-cta-note">
              Run a hospital or blood bank?{' '}
              <Link to="/register" className="home-link-strong">Register your facility</Link>
            </p>
          </div>

          {/* Decorative 3D pill stack (echoes the brand colour board) */}
          <div className="home-pill-stack" aria-hidden="true">
            <div className="home-pill home-pill-sky">
              <Search size={18} /> Search by blood group &amp; city
            </div>
            <div className="home-pill home-pill-mint">
              <Droplet size={18} /> O&minus; can give to every group
            </div>
            <div className="home-pill home-pill-cream">
              <MapPin size={18} /> Nearest facilities first
            </div>
            <div className="home-pill home-pill-blush">
              <Clock size={18} /> Request in seconds
            </div>
            <div className="home-pill home-pill-deep">
              <CheckCircle2 size={18} /> Approved &amp; reserved for you
            </div>
          </div>
        </section>

        {/* Blood groups strip */}
        <section className="home-groups" aria-label="Supported blood groups">
          <span className="home-groups-label">Every blood group, every component</span>
          <div className="home-groups-row">
            {BLOOD_GROUPS.map((group) => (
              <span key={group} className="home-group-chip">
                {group.replace('-', '−')}
              </span>
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="home-features" aria-labelledby="home-features-title">
          <h2 id="home-features-title" className="home-section-title">
            Built for the moments that matter
          </h2>
          <div className="home-feature-grid">
            <article className="home-feature-card">
              <span className="home-feature-icon home-feature-icon-sky">
                <Search size={22} />
              </span>
              <h3>Find it fast</h3>
              <p>
                Search blood and essential medicines by group, component and city. Results show the
                nearest facilities first.
              </p>
            </article>
            <article className="home-feature-card">
              <span className="home-feature-icon home-feature-icon-blush">
                <Droplet size={22} />
              </span>
              <h3>Matched safely</h3>
              <p>
                Compatible blood groups are suggested automatically. For example, an A+ patient can
                receive A+, A&minus;, O+ and O&minus;.
              </p>
            </article>
            <article className="home-feature-card">
              <span className="home-feature-icon home-feature-icon-mint">
                <ShieldCheck size={22} />
              </span>
              <h3>Verified sources</h3>
              <p>
                Hospitals are approved by an administrator before their stock appears, so you only see
                trusted facilities.
              </p>
            </article>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="home-steps" aria-labelledby="home-steps-title">
          <h2 id="home-steps-title" className="home-section-title">
            How it works
          </h2>
          <ol className="home-step-list">
            <li className="home-step">
              <span className="home-step-num">1</span>
              <h3>Search</h3>
              <p>Choose the blood group or medicine and your city, or use your location.</p>
            </li>
            <li className="home-step">
              <span className="home-step-num">2</span>
              <h3>Request</h3>
              <p>Send a request to a facility, for your city only or nationwide.</p>
            </li>
            <li className="home-step">
              <span className="home-step-num">3</span>
              <h3>Approve</h3>
              <p>The hospital reviews it and approves, keeping you updated on the status.</p>
            </li>
            <li className="home-step">
              <span className="home-step-num">4</span>
              <h3>Receive</h3>
              <p>Units are reserved for you and handed over. Every step is recorded.</p>
            </li>
          </ol>
        </section>

        {/* For hospitals */}
        <section id="for-hospitals" className="home-hospital-band">
          <div className="home-hospital-text">
            <span className="home-feature-icon home-feature-icon-deep">
              <Building2 size={22} />
            </span>
            <div>
              <h2 className="home-section-title home-section-title-left">
                Hospitals and blood banks: share what you have
              </h2>
              <p>
                Keep your stock up to date from the dashboard or straight from a Google Sheet, and
                respond to requests from patients near you.
              </p>
              <ul className="home-hospital-points">
                <li><FileSpreadsheet size={16} /> Sync inventory from a Google Sheet</li>
                <li><Droplet size={16} /> Expiry and low-stock warnings</li>
                <li><CheckCircle2 size={16} /> Approve, reject and fulfil requests</li>
              </ul>
            </div>
          </div>
          <Link to="/register" className="home-btn home-btn-primary">
            Register your hospital <ArrowRight size={17} />
          </Link>
        </section>

        {/* Closing line */}
        <section className="home-closing">
          <HeartPulse size={28} className="home-closing-icon" />
          <p className="home-closing-line">
            One drop. One link. <span className="home-title-accent">One life saved.</span>
          </p>
          <Link to={signedIn ? '/dashboard' : '/register'} className="home-btn home-btn-primary">
            {signedIn ? 'Go to your dashboard' : 'Join LifeLink today'} <ArrowRight size={17} />
          </Link>
        </section>

        <div className="home-notice">
          <MedicalNotice />
        </div>
      </main>

      <footer className="home-footer">
        LifeLink &mdash; Community Blood &amp; Essential Medicine Availability Network
      </footer>
    </div>
  );
};

export default HomePage;
