import { useGetChallenges, getGetChallengesQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Sword, Flame, Dumbbell, Shield, ChevronRight } from "lucide-react";

export function ChallengesPage() {
  const { data: challenges, isLoading } = useGetChallenges();

  const getIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case "fat loss": return Flame;
      case "muscle gain": return Dumbbell;
      case "discipline": return Shield;
      default: return Sword;
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <header className="mb-8 pt-4">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
          <Sword className="w-8 h-8 text-primary" /> Active Directives
        </h1>
        <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Commit to a 30-day program</p>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}
        </div>
      ) : challenges && challenges.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {challenges.map((challenge, index) => {
            const Icon = getIcon(challenge.category);
            const progress = challenge.totalDays > 0 ? (challenge.completedDays / challenge.totalDays) * 100 : 0;
            
            return (
              <Link key={challenge.id} href={`/challenges/${challenge.id}`}>
                <div 
                  className="bg-card border border-card-border hover:border-primary/50 p-6 rounded-2xl transition-all duration-300 flex flex-col h-full group cursor-pointer animate-in slide-in-from-bottom-4 relative overflow-hidden"
                  style={{ animationDelay: `${index * 100}ms`, animationFillMode: 'both' }}
                >
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                    <Icon className="w-24 h-24 text-primary" />
                  </div>
                  
                  <div className="relative z-10 flex-1">
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-12 h-12 rounded-xl bg-background border border-border flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Icon className="w-6 h-6 text-primary" />
                      </div>
                      {challenge.enrolled ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase bg-primary text-black">
                          Enrolled
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase bg-secondary text-muted-foreground">
                          Available
                        </span>
                      )}
                    </div>
                    
                    <h3 className="text-xl font-bold uppercase tracking-tight text-white mb-2 group-hover:text-primary transition-colors">
                      {challenge.title}
                    </h3>
                    <p className="text-muted-foreground text-sm line-clamp-2">{challenge.description}</p>
                  </div>

                  {challenge.enrolled ? (
                    <div className="mt-6 space-y-2 relative z-10">
                      <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="text-primary">{challenge.completedDays} / {challenge.totalDays}</span>
                      </div>
                      <Progress value={progress} className="h-2 bg-background border border-border" indicatorClassName="bg-primary shadow-[0_0_10px_rgba(0,255,0,0.5)]" />
                    </div>
                  ) : (
                    <div className="mt-6 flex items-center justify-between text-primary font-bold uppercase tracking-wider text-sm relative z-10 opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0">
                      <span>View Intel</span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <p className="text-muted-foreground font-bold uppercase tracking-widest">No challenges available.</p>
        </div>
      )}
    </div>
  );
}
