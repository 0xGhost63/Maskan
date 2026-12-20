export type PortalRole = 'student' | 'owner' | 'developer';

export interface DemoAccount {
  email: string;
  password: string;
  role: PortalRole;
  displayName: string;
  hostelId?: string;
  studentUid?: string | null;
  builtIn?: boolean;
}

export const PORTAL_ROLE_LABELS: Record<PortalRole, string> = {
  student: 'Student',
  owner: 'Hostel Admin',
  developer: 'Developer',
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: 'student@maskan.demo',
    password: 'student123',
    role: 'student',
    displayName: 'Hamza Tariq',
    hostelId: 'hst_alnoor_lhr',
    studentUid: 'stu_hamza',
    builtIn: true,
  },
  {
    email: 'admin@maskan.demo',
    password: 'admin123',
    role: 'owner',
    displayName: 'Al-Noor Hostel Admin',
    hostelId: 'hst_alnoor_lhr',
    builtIn: true,
  },
  {
    email: 'dev@maskan.demo',
    password: 'dev123',
    role: 'developer',
    displayName: 'Platform Developer',
    builtIn: true,
  },
];

const ACCOUNTS_KEY = 'maskan_demo_accounts';
const SESSION_KEY = 'maskan_demo_session';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function loadCustomAccounts(): DemoAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as DemoAccount[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomAccounts(accounts: DemoAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage errors
  }
}

export function findAccount(email: string): DemoAccount | undefined {
  const key = normalizeEmail(email);
  return [...DEMO_ACCOUNTS, ...loadCustomAccounts()].find((a) => a.email === key);
}

export function loginDemoAccount(
  email: string,
  password: string,
  role: PortalRole,
): { ok: true; account: DemoAccount } | { ok: false; message: string } {
  const account = findAccount(email);
  if (!account || account.password !== password) {
    return { ok: false, message: 'Incorrect email or password.' };
  }
  if (account.role !== role) {
    return {
      ok: false,
      message: `This account belongs to the ${PORTAL_ROLE_LABELS[account.role]} portal. Switch the role above to sign in.`,
    };
  }
  return { ok: true, account };
}

export function signUpDemoAccount(
  input: Omit<DemoAccount, 'builtIn'>,
): { ok: true; account: DemoAccount } | { ok: false; message: string } {
  const email = normalizeEmail(input.email);
  if (!input.displayName.trim()) return { ok: false, message: 'Please enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Please enter a valid email address.' };
  if (input.password.length < 6) return { ok: false, message: 'Password must be at least 6 characters.' };
  if (findAccount(email)) return { ok: false, message: 'An account with this email already exists. Log in instead.' };
  const account: DemoAccount = { ...input, email, displayName: input.displayName.trim() };
  saveCustomAccounts([...loadCustomAccounts(), account]);
  return { ok: true, account };
}

export function updateDemoAccount(email: string, patch: Partial<DemoAccount>) {
  const key = normalizeEmail(email);
  const accounts = loadCustomAccounts();
  if (!accounts.some((a) => a.email === key)) return;
  saveCustomAccounts(accounts.map((a) => (a.email === key ? { ...a, ...patch } : a)));
}

export function loadDemoSession(): DemoAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as DemoAccount) : null;
  } catch {
    return null;
  }
}

export function saveDemoSession(account: DemoAccount | null) {
  try {
    if (account) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...account, password: '' }));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
