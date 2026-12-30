import styles from "@/styles/user-shared.module.css";

import { getCurrentMember } from "@/utils/memberQueries";
import UserDashboardHeader from "@/components/features/user-dashboardheader";
import MemberNotFound from "./MemberNotFound";
import MemberFound from "./MemberFound";


export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const member = await getCurrentMember();
    return (<div className={styles.page}>
        <UserDashboardHeader />
        {member ? <MemberFound member={member} /> : <MemberNotFound />}
    </div>);
}
