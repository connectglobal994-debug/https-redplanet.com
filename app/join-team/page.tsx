import type { Metadata } from 'next';
import TeamHub from '@/components/TeamHub';
export const metadata: Metadata={title:'Join the Team | Red Planet',description:'Explore creative, marketing and engineering opportunities with Red Planet.'};
export default function JoinTeamPage(){ return <TeamHub/>; }
