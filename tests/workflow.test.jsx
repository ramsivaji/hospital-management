// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, inject, vi, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import { StoreProvider } from '../src/store';

function renderApp() {
  return render(<MemoryRouter initialEntries={['/']}><StoreProvider><App /></StoreProvider></MemoryRouter>);
}

async function loginAs(role) {
  const link = (await screen.findAllByRole('link', { name: role === 'doctor' ? /Doctor (portal|login)/i : /Patient (login|portal)/i }))[0];
  fireEvent.click(link);
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`Continue to ${role} portal`, 'i') }));
}

describe('CarePoint portal workflow', () => {
  const nativeFetch = globalThis.fetch;
  beforeEach(() => {
    const cookies = new Map();
    vi.stubGlobal('fetch', async (path, options = {}) => {
      const headers = { ...options.headers, Cookie: [...cookies].map(([k,v]) => k + '=' + v).join('; ') };
      const response = await nativeFetch(inject('apiUrl') + path, { ...options, headers });
      for (const header of response.headers.getSetCookie()) {
        const cookie = header.split(';')[0];
        const [key, value] = cookie.split('=');
        cookies.set(key, value);
        if (key === 'csrftoken') document.cookie = cookie;
      }
      return response;
    });
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('takes a visitor from a public directory search to booking the chosen specialist', async () => {
    renderApp();
    const search = screen.getByRole('searchbox', {name: 'Search doctors or specialties'});
    fireEvent.change(search, {target: {value: 'skin'}});
    const directory = screen.getByRole('region', {name: 'Specialist directory'});
    expect(within(directory).getAllByRole('article')).toHaveLength(1);
    fireEvent.click(within(directory).getByRole('link', {name: 'Book a visit with Dr. James Carter'}));
    fireEvent.click(await screen.findByRole('button', {name: 'Continue to patient portal'}));
    await screen.findByRole('heading', {name: 'Book an appointment'});
    expect(document.querySelector('.booking-doctor-option.selected')?.textContent).toContain('Dr. James Carter');
  });

  it('books a patient visit, completes it as a doctor, and shares a prescription and follow-up back to the patient', async () => {
    renderApp();
    await loginAs('patient');
    expect(await screen.findByRole('heading', { name: /Good morning, Jamie/i })).toBeTruthy();

    const patientView = (await (await fetch('/api/session/')).json()).data;
    expect(patientView.appointments.every((visit) => visit.patientEmail === 'patient@demo.com')).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: /Find doctors/i }));
    const doctorCard = screen.getByText('Dr. Olivia Chen').closest('.doctor-card');
    fireEvent.click(within(doctorCard).getByRole('button', { name: /Book visit/i }));
    fireEvent.change(screen.getByLabelText('Appointment date'), { target: { value: '2030-01-07' } });
    fireEvent.click(await screen.findByRole('button', { name: '9:00 AM' }));
    fireEvent.change(screen.getByLabelText('Reason for visit'), { target: { value: 'Annual cardiac check' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm appointment/i }));
    expect(await screen.findByText('Annual cardiac check')).toBeTruthy();
    const availability = await fetch('/api/availability/?doctor=doc-olivia&date=2030-01-07');
    expect((await availability.json()).occupied).toContain('09:00');

    fireEvent.click(screen.getByRole('button', { name: /Log out/i }));
    await loginAs('doctor');
    fireEvent.click(await screen.findByRole('button', {name: 'View appointments'}));
    const visitRow = (await screen.findByText('Annual cardiac check')).closest('article');
    fireEvent.click(within(visitRow).getByRole('button', { name: 'View details' }));
    fireEvent.click(screen.getByRole('button', { name: /Mark completed/i }));

    const snapshot = async () => (await (await fetch('/api/session/')).json()).data;
    expect((await snapshot()).appointments.every((visit) => visit.doctorId === 'doc-olivia')).toBe(true);
    const visit = (await snapshot()).appointments.find((appointment) => appointment.reason === 'Annual cardiac check');
    await waitFor(async () => expect((await snapshot()).appointments.find((a) => a.id === visit.id).status).toBe('Completed'));

    fireEvent.click(screen.getByRole('link', { name: 'Prescriptions' }));
    const rxAppointment = screen.getByLabelText('Completed appointment');
    fireEvent.change(rxAppointment, { target: { value: visit.id } });
    fireEvent.change(screen.getByLabelText('Diagnosis'), { target: { value: 'Healthy heart check' } });
    fireEvent.change(screen.getByLabelText('Medicine name'), { target: { value: 'Example medicine' } });
    fireEvent.change(screen.getByLabelText('Dosage'), { target: { value: '10 mg' } });
    fireEvent.change(screen.getByLabelText('Frequency'), { target: { value: 'Once daily' } });
    fireEvent.change(screen.getByLabelText('Duration'), { target: { value: '7 days' } });
    fireEvent.change(screen.getByLabelText('Doctor’s instructions'), { target: { value: 'Take with water.' } });
    fireEvent.change(screen.getByLabelText('Recommended follow-up date'), { target: { value: '2030-02-01' } });
    fireEvent.click(screen.getByRole('button', { name: /Save prescription/i }));
    await waitFor(async () => expect((await snapshot()).prescriptions.some((rx) => rx.appointmentId === visit.id && rx.diagnosis === 'Healthy heart check')).toBe(true));

    fireEvent.click(screen.getByRole('link', { name: 'Follow-up visits' }));
    fireEvent.change(screen.getByLabelText('Completed appointment'), { target: { value: visit.id } });
    fireEvent.change(screen.getByLabelText('Recommended next visit'), { target: { value: '2030-02-01' } });
    fireEvent.change(screen.getByLabelText('Consultation summary'), { target: { value: 'Continue routine monitoring.' } });
    fireEvent.change(screen.getByLabelText('Follow-up instructions'), { target: { value: 'Bring your home readings.' } });
    fireEvent.click(screen.getByRole('button', { name: /Save recommendation/i }));
    await waitFor(async () => expect((await snapshot()).followups.some((item) => item.appointmentId === visit.id && item.summary === 'Continue routine monitoring.')).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: /Log out/i }));
    await loginAs('patient');
    fireEvent.click(await screen.findByRole('link', { name: 'My prescriptions' }));
    expect(await screen.findByText('Healthy heart check')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Follow-up visits' }));
    expect(await screen.findByText('Continue routine monitoring.')).toBeTruthy();
  });
});
