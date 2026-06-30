import { useRoute } from "wouter";
import { useGetChallenge, useEnrollChallenge, useCompleteChallengeDay, getGetChallengeQueryKey, getGetChallengesQueryKey, getGetStatsQueryKey, getGetProfileQueryKey, getGetAlignmentQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useActionReward } from "@/hooks/use-action-reward";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Shield, CheckCircle2, Circle, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { CATEGORY_COLORS } from "@/lib/category-colors";

export function ChallengeDetailPage() {
  const [, params] = useRoute("/challenges/:id");
  const challengeId = params?.id ? parseInt(params.id, 10) : 0;
  
  const { data: challenge, isLoading } = useGetChallenge(challengeId, {
    query: { enabled: !!challengeId, queryKey: getGetChallengeQueryKey(challengeId) }
  });
  
  const enrollChallenge = useEnrollChallenge();
  const completeDay = useCompleteChallengeDay();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { captureAndShow } = useActionReward();

  const handleEnroll = () => {
    enrollChallenge.mutate({ challengeId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetChallengeQueryKey(challengeId) });
        queryClient.invalidateQueries({ queryKey: getGetChallengesQueryKey() });
        toast({
          title: "Enrolled in Challenge",
          description: "Your 30-day mission begins now.",
          className: "border-primary bg-primary/10 text-primary",
        });
      }
    });
  };

  const handleCompleteDay = (day: number) => {
    completeDay.mutate({ challengeId, data: { day } } as any, {
      onSuccess: () => {
        captureAndShow({ action: "Challenge Day Done", actionType: "challenge", xp: 15, evidenceLabel: "Challenge Evidence Added to Vault", alignmentType: "general" });
        queryClient.invalidateQueries({ queryKey: getGetChallengeQueryKey(challengeId) });
        queryClient.invalidateQueries({ queryKey: getGetChallengesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAlignmentQueryKey() });
      }
    });
  };

  if (isLoading) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-48 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <p className="text-muted-foreground font-bold uppercase tracking-widest">Challenge intel not found.</p>
          <Link href="/challenges">
            <Button variant="link" className="text-primary mt-4 uppercase">Return to Database</Button>
          </Link>
        </div>
      </div>
    );
  }

  const progress = challenge.totalDays > 0 ? (challenge.completedDays / challenge.totalDays) * 100 : 0;
  const catColors = CATEGORY_COLORS[challenge.category?.toUpperCase()] ?? { color: "text-muted-foreground", border: "border-white/10", bg: "bg-secondary" };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      <Link href="/challenges" className="inline-flex items-center text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Directives
      </Link>

      <div className="bg-card border border-card-border p-6 md:p-10 rounded-3xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
          <Shield className={`w-48 h-48 ${catColors.color}`} />
        </div>
        
        <div className="relative z-10">
          <div className={`inline-flex items-center justify-center px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider mb-4 ${catColors.bg} ${catColors.color} ${catColors.border}`}>
            {challenge.category}
          </div>
          
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight text-white mb-4">
            {challenge.title}
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mb-8">{challenge.description}</p>
          
          {challenge.enrolled ? (
            <div className="space-y-4 max-w-md">
              <div className="flex justify-between text-sm font-bold uppercase tracking-wider">
                <span className="text-white">Directive Progress</span>
                <span className="text-primary">{progress.toFixed(0)}%</span>
              </div>
              <Progress value={progress} className="h-3 bg-background border border-border" indicatorClassName="bg-primary shadow-[0_0_10px_rgba(0,255,0,0.5)]" />
              <div className="text-xs text-muted-foreground uppercase tracking-widest text-right">
                {challenge.completedDays} of {challenge.totalDays} Days Complete
              </div>
            </div>
          ) : (
            <Button 
              size="lg" 
              onClick={handleEnroll}
              disabled={enrollChallenge.isPending}
              className="h-16 px-10 text-lg font-bold bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_30px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl"
            >
              {enrollChallenge.isPending ? "Initializing..." : "Accept Directive"}
            </Button>
          )}
        </div>
      </div>

      {challenge.enrolled && challenge.days && (
        <div className="space-y-6">
          <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
            Timeline
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {challenge.days.map((dayObj: any) => (
              <div 
                key={dayObj.day}
                className={`p-4 rounded-xl border flex flex-col gap-4 ${
                  dayObj.completed 
                    ? 'bg-primary/5 border-primary/30' 
                    : 'bg-card border-card-border hover:border-primary/20'
                } transition-all`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">
                      Day {dayObj.day}
                    </div>
                    <div className="font-bold text-white line-clamp-1">{dayObj.title}</div>
                  </div>
                  {dayObj.completed ? (
                    <CheckCircle2 className="w-6 h-6 text-primary shrink-0 drop-shadow-[0_0_5px_rgba(0,255,0,0.5)]" />
                  ) : (
                    <Circle className="w-6 h-6 text-muted-foreground shrink-0" />
                  )}
                </div>
                
                {!dayObj.completed && (
                  <Button 
                    size="sm"
                    variant="outline"
                    onClick={() => handleCompleteDay(dayObj.day)}
                    className="w-full uppercase text-xs tracking-wider border-border hover:bg-primary hover:text-black hover:border-primary transition-all"
                  >
                    Mark Complete
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
