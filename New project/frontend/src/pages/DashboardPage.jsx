import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import JobCard from '../components/JobCard';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/StateBlock';
import { getJobById } from '../api/jobsApi';
import { getResumeRecommendations, refreshResumeRecommendations } from '../api/resumeApi';
import useAuth from '../hooks/useAuth';

export default function DashboardPage() {
  const { userId } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const run = async () => {
      if (!userId) return;
      setLoading(true);
      setError('');

      try {
        try {
          await refreshResumeRecommendations(userId);
        } catch (_) {
          // Best-effort refresh; fall back to cached recommendations.
        }

        const recommendationData = await getResumeRecommendations(userId);
        const recommendations = recommendationData?.recommendations || [];

        if (!recommendations.length) {
          setItems([]);
          return;
        }

        const detailResponses = await Promise.allSettled(
          recommendations.map((rec) => getJobById(rec.job_id))
        );

        const merged = recommendations
          .map((rec, index) => {
            const detailResult = detailResponses[index];
            if (detailResult.status !== 'fulfilled') return null;
            return {
              recommendation: rec,
              job: detailResult.value
            };
          })
          .filter(Boolean);

        setItems(merged);
      } catch (err) {
        const detail = err?.response?.data?.detail;
        if (detail === 'Resume profile not found.') {
          setError('Resume profile not found. Upload your resume to unlock recommendations.');
        } else {
          setError('Unable to load recommendations right now.');
        }
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [userId]);

  return (
    <section className="space-y-6">
      <div className="card bg-gradient-to-r from-brand-50 to-white">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">Your top resume-based job recommendations.</p>
      </div>

      {loading ? <LoadingBlock text="Loading recommendations..." /> : null}
      {!loading && error ? <ErrorBlock message={error} /> : null}

      {!loading && !error && !items.length ? (
        <EmptyBlock
          title="No recommendations yet"
          description="Upload resume and trigger recommendation generation from backend services."
        />
      ) : null}

      {!loading && !error ? (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((item) => (
            <JobCard
              key={item.recommendation.job_id}
              job={item.job}
              recommendation={item.recommendation}
            />
          ))}
        </div>
      ) : null}

      <div>
        <Link to="/profile" className="text-sm font-semibold text-brand-700 hover:underline">
          Go to Profile
        </Link>
      </div>
    </section>
  );
}
