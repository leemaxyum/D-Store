import Staff from '@/components/Staff';
import { isStaff } from '@/lib/auth';
export const dynamic='force-dynamic';
export default async function Page() { return <Staff initiallyAuthed={await isStaff()}/>; }
