import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from '../pages/public/PublicLayout';
import { HomePage } from '../pages/public/HomePage';
import {
  AboutPage,
  ContactPage,
  FeaturesPage,
  HowItWorksPage,
  PrivacyPolicyPage,
  TermsPage,
} from '../pages/public/StaticPages';
import { LoginPage } from '../pages/auth/LoginPage';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn(),
  },
}));

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

function renderPublicRoutes(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationDisplay />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Public Navigation & Home Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('renders distinct content on every public page without duplicating header/footer', () => {
    const cases: Array<{ path: string; heading: RegExp }> = [
      { path: '/', heading: /Intelligent Attendance, Gate Tracking/i },
      { path: '/features', heading: /Built for Modern Academic Attendance/i },
      { path: '/how-it-works', heading: /How CampusSync AI Works/i },
      { path: '/about', heading: /About CampusSync AI/i },
      { path: '/contact', heading: /Contact CampusSync AI/i },
      { path: '/privacy-policy', heading: /Privacy Policy/i },
      { path: '/terms', heading: /Terms & Conditions/i },
    ];

    for (const c of cases) {
      const { unmount } = renderPublicRoutes(c.path);
      expect(screen.getByRole('heading', { level: 1, name: c.heading })).toBeInTheDocument();
      expect(screen.getAllByRole('banner')).toHaveLength(1);
      expect(screen.getAllByRole('contentinfo')).toHaveLength(1);
      unmount();
    }
  });

  it('navigates via all desktop navbar links and logo, highlighting the active link', () => {
    renderPublicRoutes('/');

    const getDesktopLink = (href: string) =>
      screen
        .getByRole('navigation', { name: /Primary navigation/i })
        .querySelector(`a[href="${href}"]`) as HTMLAnchorElement;

    fireEvent.click(getDesktopLink('/features'));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/features');
    expect(getDesktopLink('/features')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(getDesktopLink('/how-it-works'));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/how-it-works');
    expect(getDesktopLink('/how-it-works')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(getDesktopLink('/about'));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/about');
    expect(getDesktopLink('/about')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(getDesktopLink('/contact'));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/contact');
    expect(getDesktopLink('/contact')).toHaveAttribute('aria-current', 'page');

    // Logo returns to Home
    const logoLink = screen.getByRole('banner').querySelector('a[href="/"]') as HTMLAnchorElement;
    fireEvent.click(logoLink);
    expect(screen.getByTestId('current-path')).toHaveTextContent('/');
    expect(getDesktopLink('/')).toHaveAttribute('aria-current', 'page');
  });

  it('opens mobile menu, closes on link click, and closes on outside click', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <PublicLayout>
          <div data-testid="outside-content">Outside</div>
        </PublicLayout>
      </MemoryRouter>
    );

    const toggleBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggleBtn);
    expect(screen.getByRole('navigation', { name: /Mobile navigation/i })).toBeInTheDocument();
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    // Clicking outside closes the mobile menu
    fireEvent.mouseDown(screen.getByTestId('outside-content'));
    expect(screen.queryByRole('navigation', { name: /Mobile navigation/i })).not.toBeInTheDocument();

    // Re-open and click a link -> closes menu
    fireEvent.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    const mobileNav = screen.getByRole('navigation', { name: /Mobile navigation/i });
    const mobileFeatures = mobileNav.querySelector('a[href="/features"]') as HTMLAnchorElement;
    fireEvent.click(mobileFeatures);
    expect(screen.queryByRole('navigation', { name: /Mobile navigation/i })).not.toBeInTheDocument();
  });

  it('navigates from Home Page Access Portal and Explore Workflows buttons', () => {
    const { unmount } = renderPublicRoutes('/');
    fireEvent.click(screen.getByRole('link', { name: /Explore Workflows/i }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/how-it-works');
    unmount();

    renderPublicRoutes('/');
    fireEvent.click(screen.getByRole('link', { name: /Access Portal/i }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();
  });

  it('validates enquiry form and handles real API success and error responses', async () => {
    renderPublicRoutes('/');

    // Submit empty form -> shows validation errors and does NOT call API
    fireEvent.click(screen.getByRole('button', { name: /Submit Enquiry/i }));
    expect(screen.getByText(/Please correct the highlighted fields/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();

    // Fill valid fields and simulate API failure
    fireEvent.change(screen.getByPlaceholderText(/Full Name \*/i), { target: { value: 'Dr. Ananya Rao' } });
    fireEvent.change(screen.getByPlaceholderText(/Email Address \*/i), { target: { value: 'ananya@college.edu' } });
    fireEvent.change(screen.getByPlaceholderText(/Subject \*/i), { target: { value: 'Campus Demo Request' } });
    fireEvent.change(screen.getByPlaceholderText(/Your message \*/i), {
      target: { value: 'We would like to evaluate CampusSync AI for 2,000 students.' },
    });

    vi.mocked(api.post).mockRejectedValueOnce({
      response: { data: { message: 'Validation error on server' } },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Validation error on server/i).length).toBeGreaterThan(0);
    });

    // Simulate API success
    vi.mocked(api.post).mockResolvedValueOnce({
      data: { message: 'Thank you for contacting CampusSync AI. We will respond shortly.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(() => {
      expect(
        screen.getAllByText(/Thank you for contacting CampusSync AI\. We will respond shortly\./i).length
      ).toBeGreaterThan(0);
    });
  });

  it('expands and collapses FAQ accordion items on HomePage', () => {
    renderPublicRoutes('/');

    const firstFaqBtn = screen.getByRole('button', {
      name: /Does CampusSync AI work without paid external AI APIs\?/i,
    });
    const secondFaqBtn = screen.getByRole('button', {
      name: /Are campus gate entries separate from classroom attendance\?/i,
    });

    expect(firstFaqBtn).toHaveAttribute('aria-expanded', 'true');
    expect(secondFaqBtn).toHaveAttribute('aria-expanded', 'false');

    // Click second FAQ -> opens second and closes first
    fireEvent.click(secondFaqBtn);
    expect(secondFaqBtn).toHaveAttribute('aria-expanded', 'true');
    expect(firstFaqBtn).toHaveAttribute('aria-expanded', 'false');

    // Click second FAQ again -> closes it
    fireEvent.click(secondFaqBtn);
    expect(secondFaqBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the navbar sticky with solid white background, no overflow-x-hidden ancestor, and scroll shadow', () => {
    renderPublicRoutes('/');

    const header = screen.getByRole('banner');
    expect(header).toHaveClass('sticky', 'top-0', 'w-full', 'bg-white', 'z-[90]');
    expect(header.parentElement).toHaveClass('overflow-x-clip');
    expect(header.parentElement).not.toHaveClass('overflow-x-hidden');

    // Simulate scrolling down
    Object.defineProperty(window, 'scrollY', { value: 300, configurable: true });
    fireEvent.scroll(window);
    expect(header).toHaveClass('shadow-[0_2px_8px_rgba(0,0,0,0.08)]');
  });
});
