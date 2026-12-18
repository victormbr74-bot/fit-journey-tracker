import { useEffect } from 'react';
import { useNavigate } from '@/lib/router-compat';

import { AppLayout } from '@/components/layout/AppLayout';
import { SocialHub } from '@/components/social/SocialHub';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { SocialSection } from '@/types/social';

interface SocialSectionPageProps {
  section: SocialSection;
}

const SocialSectionPage = ({ section }: SocialSectionPageProps) => {
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/');
    } else if (!authLoading && !profileLoading && user && !profile) {
      navigate('/onboarding');
    }
  }, [user, profile, authLoading, profileLoading, navigate]);

  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user || !profile) return null;

  return (
    <AppLayout>
      <SocialHub profile={profile} defaultSection={section} showSectionTabs={false} />
    </AppLayout>
  );
};

export default SocialSectionPage;
