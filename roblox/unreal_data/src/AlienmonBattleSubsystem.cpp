#include "Battle/AlienmonBattleSubsystem.h"

#include "Audio/AlienmonAudio.h"
#include "Battle/AlienmonBattleMath.h"
#include "Battle/AlienmonBattleWidget.h"
#include "Battle/AlienmonBattleFX.h"
#include "Battle/AlienmonGameData.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Creatures/AlienmonSpeciesData.h"
#include "Creatures/AlienmonWildCreature.h"
#include "Creatures/AlienmonWildlifeSubsystem.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "HAL/IConsoleManager.h"
#include "InputCoreTypes.h"
#include "Kismet/GameplayStatics.h"
#include "World/AlienmonPortalSubsystem.h"
#include "UI/AlienmonBagMenu.h"
#include "UI/AlienmonDexMenu.h"
#include "UI/AlienmonStartMenu.h"
#include "World/AlienmonStoryRunner.h"
#include "UI/AlienmonTeamMenu.h"
#include "NPC/AlienmonNPC.h"
#include "NPC/AlienmonNPCSubsystem.h"
#include "Player/AlienmonPlayerCharacter.h"
#include "Engine/TextRenderActor.h"
#include "Components/TextRenderComponent.h"

DEFINE_LOG_CATEGORY_STATIC(LogAlienmonBattle, Log, All);

namespace
{
	const FName Struggle(TEXT("Struggle"));
	const FName TrainerHealId(TEXT("__trainer_heal"));
	FString StatusWord(FName S) { return S == TEXT("burn") ? TEXT("burned") : S == TEXT("poison") ? TEXT("poisoned") : S == TEXT("shock") ? TEXT("shocked") : TEXT("frozen"); }
	FString StatWord(const FString& K)
	{
		return K == TEXT("atk") ? TEXT("attack") : K == TEXT("def") ? TEXT("defense") : K == TEXT("spa") ? TEXT("focus") : K == TEXT("spd") ? TEXT("resolve") : K == TEXT("spe") ? TEXT("speed") : TEXT("accuracy");
	}
	/** gap between the two Alienmon by their heights */
	float BattleSep(float HW, float HP) { return FMath::Clamp(170.f + (HW + HP) * 0.65f, 220.f, 650.f); }
	FVector Ground(UWorld* W, const FVector& P)
	{
		FHitResult H;
		// world geometry only (never Rook's capsule or a creature)
		if (W->LineTraceSingleByObjectType(H, P + FVector(0, 0, 400.f), P - FVector(0, 0, 1500.f), FCollisionObjectQueryParams(ECC_WorldStatic))) return H.ImpactPoint;
		return P;
	}
}

bool UAlienmonBattleSubsystem::DoesSupportWorldType(const EWorldType::Type WorldType) const
{
	return WorldType == EWorldType::Game || WorldType == EWorldType::PIE;
}

void UAlienmonBattleSubsystem::Deinitialize()
{
	Queue.Reset();
	Super::Deinitialize();
}

// ------------------------------------------------------------------ start

bool UAlienmonBattleSubsystem::CanStart()
{
	if (IsActive()) return false;
	UWorld* World = GetWorld();
	if (const UAlienmonTeamMenu* TM = World->GetSubsystem<UAlienmonTeamMenu>(); TM && TM->IsOpen()) return false;
	if (const UAlienmonNPCSubsystem* NS = World->GetSubsystem<UAlienmonNPCSubsystem>(); NS && NS->IsTalking()) return false;
	if (const UAlienmonBagMenu* BM = World->GetSubsystem<UAlienmonBagMenu>(); BM && BM->IsOpen()) return false;
	if (const UAlienmonStartMenu* SM = World->GetSubsystem<UAlienmonStartMenu>(); SM && SM->IsOpen()) return false;
	if (const UAlienmonDexMenu* DM = World->GetSubsystem<UAlienmonDexMenu>(); DM && DM->IsOpen()) return false;
	if (const UAlienmonStoryRunner* SR = World->GetSubsystem<UAlienmonStoryRunner>(); SR && SR->IsPlaying()) return false;
	APlayerController* PC = World->GetFirstPlayerController();
	ACharacter* Rook = PC ? Cast<ACharacter>(PC->GetPawn()) : nullptr;
	GD = UAlienmonGameData::Get(World);
	if (!Rook || !GD || !GD->IsReady()) return false;
	GD->EnsureStarterTeam();
	if (GD->LeadIndex() == INDEX_NONE) GD->HealAll();  // no Recovery Bay yet: the team rests
	MineIdx = GD->LeadIndex();
	return MineIdx != INDEX_NONE && GD->FindSpecies(Mine().Species) != nullptr;
}

bool UAlienmonBattleSubsystem::StartWild(AAlienmonWildCreature* InWild)
{
	if (!InWild || !InWild->Species || !CanStart()) return false;
	Rng.Initialize(FPlatformTime::Cycles());
	bTrainer = false;
	Extras = FAlienmonBattleExtras(); bLastCaught = false; SyncsDone = 0;
	Wild = InWild;
	UAlienmonWildlifeSubsystem* WL = GetWorld()->GetSubsystem<UAlienmonWildlifeSubsystem>();
	Foe = GD->MakeMon(Wild->Species->SpeciesId, WL ? WL->RollLevel(Wild) : 5, Rng);
	GD->MarkSeen(Foe.Species);
	SetupScene();
	Add(FString::Printf(TEXT("A wild %s appeared!"), *Foe.Species.ToString()), [this]() { Wild->PlayClip(TEXT("cast")); }, 1.6f);
	Add(FString::Printf(TEXT("Go, %s!"), *Mine().Species.ToString()), [this]() { if (Partner) { Tween(Partner, 1.f, 0.45f); Partner->PlayClip(TEXT("win")); } }, 1.3f);
	Add(TEXT(""), [this]() { OpenMainMenu(); }, 0.f);
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle start: %s Lv%d (HP %d) vs wild %s Lv%d (HP %d)"), *Mine().Species.ToString(), Mine().Level, Mine().HP,
		*Foe.Species.ToString(), Foe.Level, Foe.HP);
	return true;
}

bool UAlienmonBattleSubsystem::StartLegendary(FName Species, int32 Level, const FVector& At)
{
	if (!CanStart() || !GD->FindSpecies(Species)) { Extras = FAlienmonBattleExtras(); return false; }
	Rng.Initialize(FPlatformTime::Cycles());
	bTrainer = false; Extras.bLegendary = true; SyncsDone = 0; TurnNo = 0; bLastCaught = false;
	TrainerNPC = nullptr;
	APawn* Rook = GetWorld()->GetFirstPlayerController()->GetPawn();
	FVector Dir = (Rook->GetActorLocation() - At).GetSafeNormal2D();
	if (bArena && !ArenaAxis.IsNearlyZero()) Dir = ArenaAxis;
	if (Dir.IsNearlyZero()) Dir = FVector::ForwardVector;
	const UAlienmonSpeciesData* FS = GD->FindSpecies(Species);
	const UAlienmonSpeciesData* PS = GD->FindSpecies(Mine().Species);
	const float Sep = BattleSep(FS ? FS->HeightCm : 60.f, PS ? PS->HeightCm : 60.f);
	FoeSpot = Ground(GetWorld(), bArena ? ArenaC - Dir * Sep * 0.5f : At);
	bArena = false;
	FoeFacing = Dir.Rotation();
	// Rook lines up on the other side (SpawnPartner puts his partner between them, him behind it)
	if (ACharacter* C = Cast<ACharacter>(Rook))
		C->SetActorLocation(Ground(GetWorld(), FoeSpot + Dir * (Sep + 250.f)) + FVector(0, 0, C->GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 2.f), false, nullptr, ETeleportType::TeleportPhysics);
	Foe = GD->MakeMon(Species, Level, Rng);
	GD->MarkSeen(Foe.Species);
	Wild = SpawnFoe(Species);
	if (!Wild) { Extras = FAlienmonBattleExtras(); return false; }
	SetupScene();
	Add(FString::Printf(TEXT("%s stands before Rook!"), *Species.ToString()), [this, Species]() { if (Wild) Wild->PlayClip(TEXT("cast")); UAlienmonAudio::Cry(this, Species); Shake = FMath::Max(Shake, 12.f); }, 2.2f);
	QueueHook(Species);
	AddAlly();
	Add(FString::Printf(TEXT("Go, %s!"), *Mine().Species.ToString()), [this]() { if (Partner) { Tween(Partner, 1.f, 0.45f); Partner->PlayClip(TEXT("win")); } }, 1.3f);
	Add(TEXT(""), [this]() { OpenMainMenu(); }, 0.f);
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle start: %s Lv%d vs legendary %s Lv%d (syncs %d%s)"), *Mine().Species.ToString(), Mine().Level, *Species.ToString(), Level, Extras.Syncs,
		Extras.bImmortal ? TEXT(", immortal") : TEXT(""));
	return true;
}

void UAlienmonBattleSubsystem::QueueHook(FName Species)
{
	for (const FAlienmonBattleExtras::FHook& H : Extras.Hooks)
	{
		if (H.Species != Species) continue;
		const FString Rift = H.Rift, Sky = H.Sky;
		Add(H.Line.IsEmpty() ? FString() : H.Who.IsEmpty() ? H.Line : H.Who + TEXT(": ") + H.Line, [this, Rift, Sky, Line = H.Line]()
		{
			if (OnHook) OnHook(Rift, Sky);
			if (!Rift.IsEmpty()) Shake = FMath::Max(Shake, 16.f);
			UAlienmonAudio::Voice(this, Line);
		}, H.Line.IsEmpty() ? 0.8f : FMath::Clamp(1.6f + H.Line.Len() / 28.f, 2.f, 5.f));
	}
}

void UAlienmonBattleSubsystem::AddAlly()
{
	if (Extras.AllySpecies.IsNone() || !GD->FindSpecies(Extras.AllySpecies)) return;
	FAlienmonMon M = GD->MakeMon(Extras.AllySpecies, FMath::Max(1, Extras.AllyLevel), Rng);
	M.GuestOf = Extras.AllyWho.IsEmpty() ? FString(TEXT("a friend")) : Extras.AllyWho;
	GD->Party.Add(M);
	Add(FString::Printf(TEXT("%s's %s stands with Rook's team!"), *M.GuestOf, *M.Species.ToString()), nullptr, 1.8f);
}

TArray<TPair<FName, int32>> UAlienmonBattleSubsystem::TeamOf(const AAlienmonNPC* N, int32& OutPrize)
{
	TArray<TPair<FName, int32>> T;
	if (!N->Team.IsEmpty())
	{
		TArray<FString> Parts; N->Team.ParseIntoArray(Parts, TEXT("|"));
		for (const FString& P : Parts)
		{
			FString Sp, Lv;
			if (P.Split(TEXT(":"), &Sp, &Lv) && GD->FindSpecies(FName(*Sp))) T.Add(TPair<FName, int32>(FName(*Sp), FMath::Clamp(FCString::Atoi(*Lv), 1, 100)));
		}
	}
	if (T.Num() == 0)
	{
		// as the web game's route Linkers: the wild Alienmon of their own area, picked by a hash of the name
		TArray<FName> Pool; int32 L0 = 3, L1 = 7;
		const UAlienmonWildlifeSubsystem* WL = GetWorld()->GetSubsystem<UAlienmonWildlifeSubsystem>();
		if (!WL || !WL->NearestPool(N->GetActorLocation(), Pool, L0, L1)) Pool = { TEXT("Dunetrot") };
		Pool.RemoveAll([this](const FName& S) { return GD->FindSpecies(S) == nullptr; });
		if (Pool.Num() == 0) return T;
		uint32 H = 0;
		for (const TCHAR C : N->DisplayName) H = H * 31u + uint32(C);
		const int32 Count = 1 + int32(H % 2u) + (L0 >= 8 ? 1 : 0);
		for (int32 i = 0; i < Count; ++i)
			T.Add(TPair<FName, int32>(Pool[(H >> (i * 3)) % uint32(Pool.Num())], L0 + int32((H >> (i * 2 + 5)) % uint32(FMath::Max(1, L1 - L0 + 1)))));
	}
	int32 Sum = 0; for (const TPair<FName, int32>& X : T) Sum += X.Value;
	OutPrize = N->Prize > 0 ? N->Prize : 60 * Sum;  // the web game's prize rule
	return T;
}

AAlienmonWildCreature* UAlienmonBattleSubsystem::SpawnFoe(FName Species)
{
	UWorld* World = GetWorld();
	UAlienmonSpeciesData* S = GD->FindSpecies(Species);
	FActorSpawnParameters SP; SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AAlienmonWildCreature* C = World->SpawnActor<AAlienmonWildCreature>(AAlienmonWildCreature::StaticClass(), FoeSpot, FoeFacing, SP);
	if (!C) return nullptr;
	C->Init(S, FoeSpot, 0.f, 3);
	C->SetBattleMode(true);
	C->SetActorRotation(FoeFacing);
	return C;
}

bool UAlienmonBattleSubsystem::StartTrainer(AAlienmonNPC* N)
{
	if (!N || !CanStart()) return false;
	int32 Prize = 0;
	const TArray<TPair<FName, int32>> Team = TeamOf(N, Prize);
	TrainerNPC = N;
	const bool bOk = BeginTrainer(N->DisplayName, N->Id, Team, Prize, N->GetActorLocation(), N->GetActorForwardVector());
	// the trainer turns to the fight (NPC talking mode faces its partner smoothly) until the battle ends
	if (bOk) N->SetTalking(true, Wild ? (const AActor*)Wild : (const AActor*)GetWorld()->GetFirstPlayerController()->GetPawn());
	return bOk;
}

bool UAlienmonBattleSubsystem::StartSolo(const FString& Name, FName Id, const FString& Team, int32 Prize, const FVector& At)
{
	if (!CanStart() || !GD) return false;
	TArray<TPair<FName, int32>> T;
	TArray<FString> Parts;
	Team.ParseIntoArray(Parts, TEXT("|"));
	for (const FString& P : Parts)
	{
		FString Sp, Lv;
		if (P.Split(TEXT(":"), &Sp, &Lv) && GD->FindSpecies(FName(*Sp))) T.Add(TPair<FName, int32>(FName(*Sp), FMath::Clamp(FCString::Atoi(*Lv), 1, 100)));
	}
	TrainerNPC = nullptr;
	return BeginTrainer(Name, Id, T, Prize, At, FVector::ForwardVector);
}

bool UAlienmonBattleSubsystem::BeginTrainer(const FString& Name, FName Id, const TArray<TPair<FName, int32>>& Team, int32 Prize, const FVector& At, const FVector& Facing)
{
	Rng.Initialize(FPlatformTime::Cycles());
	TrTeam = Team;
	if (TrTeam.Num() == 0) { Extras = FAlienmonBattleExtras(); return false; }
	bTrainer = true; Extras.bLegendary = false; bLastCaught = false;
	TrPrize = Prize; TrIdx = 0; TurnNo = 0;
	TrHeals = Prize >= 1500 ? 2 : TrTeam.Num() >= 3 ? 1 : 0;   // story bosses carry two Med Gels, bigger teams one
	TrainerName = Name; TrainerId = Id;
	// the trainer's partner stands between them and Rook
	APawn* Rook = GetWorld()->GetFirstPlayerController()->GetPawn();
	FVector Dir = (Rook->GetActorLocation() - At).GetSafeNormal2D();
	if (Dir.IsNearlyZero()) Dir = Facing;
	if (bArena)
	{
		// an arena: the Alienmon meet in its middle, the trainer stands 2 m behind theirs, Rook behind his partner
		bArena = false;
		if (!ArenaAxis.IsNearlyZero()) Dir = ArenaAxis;
		const UAlienmonSpeciesData* FS = GD->FindSpecies(TrTeam[0].Key);
		const UAlienmonSpeciesData* PS = GD->FindSpecies(Mine().Species);
		const float Sep = BattleSep(FS ? FS->HeightCm : 60.f, PS ? PS->HeightCm : 60.f);
		FoeSpot = Ground(GetWorld(), ArenaC - Dir * Sep * 0.5f);
		if (AAlienmonNPC* N = TrainerNPC.Get()) N->PlaceAt(Ground(GetWorld(), FoeSpot - Dir * 200.f), Dir.Rotation());
		if (ACharacter* C = Cast<ACharacter>(Rook))
			C->SetActorLocation(Ground(GetWorld(), ArenaC + Dir * (Sep * 0.5f + 250.f)) + FVector(0, 0, C->GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 2.f),
								false, nullptr, ETeleportType::TeleportPhysics);
		UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: arena at %s, axis %s"), *ArenaC.ToString(), *Dir.ToString());
	}
	else FoeSpot = Ground(GetWorld(), At + Dir * 200.f);
	FoeFacing = Dir.Rotation();
	Foe = GD->MakeMon(TrTeam[0].Key, TrTeam[0].Value, Rng);
	GD->MarkSeen(Foe.Species);
	Wild = SpawnFoe(Foe.Species);
	if (!Wild) { bTrainer = false; Extras = FAlienmonBattleExtras(); return false; }
	Wild->SetActorScale3D(FVector(0.01f));
	SetupScene();
	Add(FString::Printf(TEXT("%s wants to battle!"), *TrainerName), nullptr, 1.6f);
	Add(FString::Printf(TEXT("%s sent out %s!"), *TrainerName, *Foe.Species.ToString()), [this]() { if (Wild) { Tween(Wild, 1.f, 0.45f); Wild->PlayClip(TEXT("cast")); } }, 1.4f);
	QueueHook(Foe.Species);
	AddAlly();
	Add(FString::Printf(TEXT("Go, %s!"), *Mine().Species.ToString()), [this]() { if (Partner) { Tween(Partner, 1.f, 0.45f); Partner->PlayClip(TEXT("win")); } }, 1.3f);
	Add(TEXT(""), [this]() { OpenMainMenu(); }, 0.f);
	FString Desc; for (const TPair<FName, int32>& X : TrTeam) Desc += FString::Printf(TEXT(" %s Lv%d"), *X.Key.ToString(), X.Value);
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle start: %s Lv%d vs trainer %s (%s):%s, prize %d"), *Mine().Species.ToString(), Mine().Level, *TrainerName, *TrainerId.ToString(), *Desc, TrPrize);
	return true;
}

void UAlienmonBattleSubsystem::SetupScene()
{
	UWorld* World = GetWorld();
	APlayerController* PC = World->GetFirstPlayerController();
	ACharacter* Rook = PC ? Cast<ACharacter>(PC->GetPawn()) : nullptr;
	Runs = 0;
	Wild->SetBattleMode(true);

	// Rook stops; input goes to the battle menu
	if (UCharacterMovementComponent* CM = Rook->GetCharacterMovement()) CM->StopMovementImmediately();
	Rook->DisableInput(PC);

	SpawnPartner();
	PlaceCamera();
	// tall drift grass would hide small Alienmon: the fields around the battle step aside until it's over
	{
		const FVector C = Wild->GetActorLocation();
		// ...and any field between the camera and either Alienmon (a neighbouring patch can stand right in front of the lens)
		TArray<FVector> Sight;
		if (Cam)
		{
			const FVector From = Cam->GetActorLocation();
			for (const AActor* A : { (AActor*)Wild.Get(), (AActor*)Partner.Get() })
			{
				if (!A) continue;
				const FVector To = A->GetActorLocation() + FVector(0, 0, 40.f);
				const int32 N = FMath::Max(2, FMath::CeilToInt(FVector::Dist(From, To) / 100.f));
				for (int32 i = 0; i <= N; ++i) Sight.Add(FMath::Lerp(From, To, float(i) / N));
			}
		}
		for (TActorIterator<AStaticMeshActor> It(World); It; ++It)
		{
			UStaticMeshComponent* SMC = It->GetStaticMeshComponent();
			const UStaticMesh* SM = SMC ? SMC->GetStaticMesh() : nullptr;
			if (!SM || !SM->GetName().Contains(TEXT("Grass")) || It->IsHidden()) continue;
			const FBox Bounds = It->GetComponentsBoundingBox(true);  // true: grass has no collision (walk-through)
			bool bInView = Bounds.ComputeSquaredDistanceToPoint(C) <= FMath::Square(900.f);
			for (int32 i = 0; !bInView && i < Sight.Num(); ++i) bInView = Bounds.ComputeSquaredDistanceToPoint(Sight[i]) < FMath::Square(150.f);
			if (!bInView) continue;
			It->SetActorHiddenInGame(true);
			HiddenGrass.Add(*It);
		}
		UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: %d grass fields stepped aside"), HiddenGrass.Num());
	}

	Widget = CreateWidget<UAlienmonBattleWidget>(PC, UAlienmonBattleWidget::StaticClass());
	if (Widget) Widget->AddToViewport(10);
	RefreshHUD();
	Queue.Reset();
	Phase = EPhase::Steps;
}

void UAlienmonBattleSubsystem::SpawnPartner()
{
	UWorld* World = GetWorld();
	APawn* Rook = World->GetFirstPlayerController()->GetPawn();
	const FVector WPos = Wild->GetActorLocation();
	FVector Dir = (Rook->GetActorLocation() - WPos).GetSafeNormal2D();
	if (Dir.IsNearlyZero()) Dir = FVector(1, 0, 0);
	UAlienmonSpeciesData* PS = GD->FindSpecies(Mine().Species);
	const float HP = PS ? PS->HeightCm : 60.f, HW = Wild->HeightCm();
	const float Sep = BattleSep(HW, HP);
	const FVector PPos = Ground(World, WPos + Dir * Sep);
	const FVector Side = FVector::CrossProduct(FVector::UpVector, -Dir);  // partner's right, looking at the foe

	if (Partner) Partner->Destroy();
	FActorSpawnParameters SP; SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Partner = World->SpawnActor<AAlienmonWildCreature>(AAlienmonWildCreature::StaticClass(), PPos, (-Dir).Rotation(), SP);
	if (Partner)
	{
		Partner->Init(PS, PPos, 0.f, 1);
		Partner->SetBattleMode(true);
		Partner->SetActorRotation((-Dir).Rotation());
		Partner->SetActorScale3D(FVector(0.01f));
	}
	Wild->SetActorRotation(Dir.Rotation());

	// Rook steps back behind his partner, a little to the left so the camera (on the right) sees past him
	if (ACharacter* C = Cast<ACharacter>(Rook))
	{
		const FVector R = Ground(World, PPos + Dir * (130.f + HP * 0.5f) - Side * 90.f);
		C->SetActorLocation(R + FVector(0, 0, C->GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 2.f), false, nullptr, ETeleportType::TeleportPhysics);
		const FRotator Face = (WPos - R).GetSafeNormal2D().Rotation();
		C->SetActorRotation(Face);
		if (AController* Ctl = C->GetController()) Ctl->SetControlRotation(FRotator(-10.f, Face.Yaw, 0.f));
	}
}

void UAlienmonBattleSubsystem::PlaceCamera()
{
	UWorld* World = GetWorld();
	const FVector W = Wild->GetActorLocation(), P = Partner ? Partner->GetActorLocation() : W;
	const float L = FVector::Dist2D(W, P);
	UAlienmonSpeciesData* PS = GD->FindSpecies(Mine().Species);
	const float HP = PS ? PS->HeightCm : 60.f, HW = Wild->HeightCm(), HMax = FMath::Max(HP, HW);
	const FVector Fwd = (W - P).GetSafeNormal2D(), Side = FVector::CrossProduct(FVector::UpVector, Fwd);
	// 2026-12-16: higher and further back than before - Rook (165 cm) and trainers stand in the shot, and the old
	// eye height (120 cm + creature) cut their heads off; the look point sits at least at people's waist height
	// 3/4 side view of the two creatures, distance from what has to fit (their gap and size), ~17 deg down; the look
	// point sits below the subjects' middle so they frame in the upper-middle of the screen, clear of the dialogue box
	// Rook (standing behind his partner) has to be in the shot too: frame the middle of all three, wide enough for the
	// spread across the view
	const APawn* RookPawn = World->GetFirstPlayerController() ? World->GetFirstPlayerController()->GetPawn() : nullptr;
	const FVector RP = RookPawn ? RookPawn->GetActorLocation() - FVector(0, 0, 90.f) : P;
	// people never pull the camera in, walls and cliffs do
	CamIgnore.Reset();
	for (TActorIterator<AAlienmonNPC> It(World); It; ++It)
		if (FVector::DistSquared(It->GetActorLocation(), W) < FMath::Square(3500.f)) CamIgnore.Add(*It);
	for (TActorIterator<AActor> It(World); It; ++It)  // thin set pieces (the rift engine's pylons) never pull it in either
		if (It->ActorHasTag(TEXT("BattleCamIgnore"))) CamIgnore.Add(*It);
	FCollisionQueryParams Q(SCENE_QUERY_STAT(BattleCam), false);
	Q.AddIgnoredActor(World->GetFirstPlayerController()->GetPawn());
	for (const TWeakObjectPtr<AActor>& A : CamIgnore) if (A.IsValid()) Q.AddIgnoredActor(A.Get());
	if (Partner) Q.AddIgnoredActor(Partner);
	if (Wild) Q.AddIgnoredActor(Wild);
	if (AAlienmonNPC* TN = TrainerNPC.Get()) Q.AddIgnoredActor(TN);
	// the preferred 3/4 view first; if a wall or prop is in the way, orbit round the fight to the first clear angle
	// (in town squares the old camera just slid in to the wall and lost Rook and the trainer)
	const FVector Dh0 = (-Fwd * 0.7f + Side).GetSafeNormal();
	FVector CamAt, Look, Ideal; float D = 0.f, BestFrac = -9.f; FHitResult H;
	for (const float Ang : { 0.f, 35.f, -35.f, 70.f, -70.f, 110.f, -110.f, 150.f, -150.f, 180.f })
	{
		const FVector Dh = Dh0.RotateAngleAxis(Ang, FVector::UpVector);
		const FVector Across = FVector::CrossProduct(FVector::UpVector, Dh);
		float AMin = FMath::Min3(FVector::DotProduct(W, Across), FVector::DotProduct(P, Across), FVector::DotProduct(RP, Across));
		float AMax = FMath::Max3(FVector::DotProduct(W, Across), FVector::DotProduct(P, Across), FVector::DotProduct(RP, Across));
		if (const AAlienmonNPC* TN = TrainerNPC.Get())
		{
			const float T = FVector::DotProduct(TN->GetActorLocation(), Across);
			AMin = FMath::Min(AMin, T); AMax = FMath::Max(AMax, T);
		}
		const FVector Mid = (W + P) * 0.5f + Across * ((AMin + AMax) * 0.5f - FVector::DotProduct((W + P) * 0.5f, Across));
		// people (165 cm) are in the shot: never closer than ~6 m
		const float Dc = FMath::Clamp((AMax - AMin) * 1.25f + HMax * 2.2f + 170.f, 520.f, 1600.f);
		FVector C = Mid + Dh * Dc + FVector(0, 0, Dc * 0.3f + HMax * 0.5f);
		C.Z = FMath::Max(C.Z, Ground(World, C).Z + 120.f);
		const FVector Lk = Mid + Fwd * L * 0.08f + FVector(0, 0, HMax * 0.45f - Dc * 0.07f);
		const FVector From = Lk + FVector(0, 0, 40.f);
		FHitResult Hc;
		const bool bHit = World->SweepSingleByChannel(Hc, From, C, FQuat::Identity, ECC_Camera, FCollisionShape::MakeSphere(18.f), Q) && !Hc.bStartPenetrating;
		const float Frac = bHit ? Hc.Distance / FMath::Max(1.f, FVector::Dist(From, C)) : 1.f;
		// a boulder or post in front of a creature is as bad as a wall behind the lens (2026-12-30: a rock hid Plazmo all battle)
		float Clear = Frac;
		if (Frac > 0.6f)
		{
			const FVector Eye = bHit ? Hc.Location : C;
			auto Hidden = [&](const FVector& Feet, float Tall) { int32 N = 0; for (const float K : { 0.2f, 0.55f, 0.9f }) { FHitResult Hs; if (World->LineTraceSingleByChannel(Hs, Eye, Feet + FVector(0, 0, FMath::Max(15.f, Tall * K)), ECC_Visibility, Q)) ++N; } return N; };
			Clear -= 0.17f * (Hidden(W, HW) + Hidden(P, HP)) + 0.05f * Hidden(RP, 165.f);
		}
		if (Clear > BestFrac + 0.05f)
		{
			BestFrac = Clear; D = Dc; Look = Lk; Ideal = C; H = Hc;
			CamAt = bHit ? Hc.Location + (From - C).GetSafeNormal() * 8.f : C;
		}
		if (Clear >= 0.92f) break;
	}
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle camera at %s looking at %s (wild %s, partner %s, rook %s, D %.0f, hit %s at %.0f)"), *CamAt.ToCompactString(), *Look.ToCompactString(), *W.ToCompactString(), *P.ToCompactString(), *RP.ToCompactString(), D,
		H.bBlockingHit && H.GetActor() ? *H.GetActor()->GetName() : TEXT("-"), H.Distance);
	FActorSpawnParameters SP; SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Cam = World->SpawnActor<ACameraActor>(CamAt, (Look - CamAt).Rotation(), SP);
	{
		// remember the framing as an orbit about the look point; the player can turn and zoom it (UpdateCamera)
		const FVector Off = Ideal - Look;
		CamLook = Look;
		CamDist0 = FMath::Max(150.f, Off.Size());
		CamYaw0 = FMath::RadiansToDegrees(FMath::Atan2(Off.Y, Off.X));
		CamPitch0 = FMath::RadiansToDegrees(FMath::Asin(FMath::Clamp(Off.Z / CamDist0, -1.f, 1.f)));
		CamYaw = 0.f; CamPitch = 0.f; CamZoom = 1.f;
		CamPos = CamAt;
		// the close shot during an attack: just the two creatures
		CloseLook = (W + P) * 0.5f + FVector(0, 0, HMax * 0.42f);
		CloseShare = FMath::Clamp((L * 1.15f + HMax * 1.9f + 90.f) / CamDist0, 0.4f, 1.f);
		CloseLeft = 0.f; Close = 0.f;
	}
	if (Cam)
	{
		Cam->GetCameraComponent()->SetFieldOfView(55.f);
		Cam->GetCameraComponent()->bConstrainAspectRatio = false;
		World->GetFirstPlayerController()->SetViewTargetWithBlend(Cam, 0.7f, VTBlend_EaseInOut, 2.f);
	}
}

// ------------------------------------------------------------------ steps

void UAlienmonBattleSubsystem::Add(const FString& Text, TFunction<void()> Do, float Wait)
{
	Queue.Add({ Text, MoveTemp(Do), Wait });
}

void UAlienmonBattleSubsystem::Then(const FString& Text, TFunction<void()> Do, float Wait)
{
	Queue.Insert({ Text, MoveTemp(Do), Wait }, FMath::Min(InsertAt++, Queue.Num()));
}

void UAlienmonBattleSubsystem::RunNextStep()
{
	if (Queue.Num() == 0) return;
	FStep S = MoveTemp(Queue[0]);
	Queue.RemoveAt(0);
	InsertAt = 0;
	if (!S.Text.IsEmpty() && Widget) Widget->SetMessage(S.Text);
	if (!S.Text.IsEmpty()) UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: %s"), *S.Text);
	UAlienmonAudio::ForBattleText(this, S.Text);
	StepLeft = S.Wait;
	StepAge = 0.f;
	if (S.Do) S.Do();
}

void UAlienmonBattleSubsystem::Tick(float Dt)
{
	// scale tweens (beam in / out, faint, capture)
	for (int32 i = Tweens.Num() - 1; i >= 0; --i)
	{
		FTween& T = Tweens[i];
		AActor* A = T.A.Get();
		if (!A) { Tweens.RemoveAt(i); continue; }
		T.T += Dt;
		const float K = FMath::Clamp(T.T / T.Dur, 0.f, 1.f), E = K * K * (3.f - 2.f * K);
		A->SetActorScale3D(FVector(FMath::Max(0.01f, FMath::Lerp(T.From, T.To, E))));
		if (K >= 1.f) Tweens.RemoveAt(i);
	}
	UpdateNudges(Dt);
	UpdatePopups(Dt);
	if (HitStopLeft > 0.f)
	{
		HitStopLeft -= Dt;
		if (HitStopLeft <= 0.f) for (AActor* A : { (AActor*)Partner, (AActor*)Wild }) if (A) A->CustomTimeDilation = 1.f;
	}
	if (Phase == EPhase::None) return;
	UpdateCamera(Dt);

	const bool bOk = Pressed({ EKeys::SpaceBar, EKeys::Enter, EKeys::E, EKeys::Gamepad_FaceButton_Bottom });
	switch (Phase)
	{
	case EPhase::Steps:
		StepAge += Dt;
		StepLeft -= Dt * (bAutoPlay ? 1.6f : 1.f);
		if (bOk && StepAge > 0.25f) StepLeft = 0.f;  // confirm skips ahead
		if (StepLeft <= 0.f) RunNextStep();
		break;
	case EPhase::Menu: case EPhase::Moves: case EPhase::Pods: case EPhase::Switch: case EPhase::Bag: case EPhase::BagTarget:
		if (bAutoPlay)
		{
			StepAge += Dt;
			if (StepAge < 0.6f) break;
			StepAge = 0.f;
			const float FoeF = float(Foe.HP) / FMath::Max(1, GD->MaxHP(Foe));
			const bool bPod = bAutoCapture && !bTrainer && (!Extras.bLegendary || Extras.Syncs > 0) && FoeF < 0.45f && GD->Pods.FindRef(TEXT("stasis")) > 0;
			if (Phase == EPhase::Menu) { Sel = bPod ? 3 : (Extras.bImmortal && TurnNo >= Extras.Listen) ? 4 : 0; Confirm(); }
			else if (Phase == EPhase::Bag || Phase == EPhase::BagTarget) Back();
			else if (Phase == EPhase::Pods) { Sel = 0; Confirm(); }
			else if (Phase == EPhase::Switch) { Sel = GD->LeadIndex(); Confirm(); }
			else
			{
				// best damage against this foe
				int32 Best = 0; float BestV = -1.f;
				for (int32 i = 0; i < Mine().Moves.Num(); ++i)
				{
					const FAlienmonMoveRow* R = GD->FindMove(Mine().Moves[i]);
					if (!R || Mine().PP[i] <= 0) continue;
					const float V = R->Power ? R->Power * GD->Effectiveness(R->Type, Foe.Species) : 20.f;
					if (V > BestV) { BestV = V; Best = i; }
				}
				Sel = Best; Confirm();
			}
			break;
		}
		if (Pressed({ EKeys::W, EKeys::Up, EKeys::Gamepad_DPad_Up })) Move(-1);
		if (Pressed({ EKeys::S, EKeys::Down, EKeys::Gamepad_DPad_Down })) Move(1);
		{
			static const FKey Num[] = { EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four };
			for (int32 i = 0; i < 4; ++i) if (Pressed({ Num[i] })) { Sel = i; Confirm(); return; }
		}
		if (bOk) Confirm();
		else if (Pressed({ EKeys::Escape, EKeys::Q, EKeys::BackSpace, EKeys::Gamepad_FaceButton_Right })) Back();
		break;
	case EPhase::Sync:
		SyncX += SyncDir * SyncSpeed * Dt;
		if (SyncX > 150.f) { SyncX = 150.f; SyncDir = -1.f; }
		if (SyncX < 10.f) { SyncX = 10.f; SyncDir = 1.f; }
		if (Widget) Widget->SetSync(SyncX, SyncC, SyncW);
		StepAge += Dt;
		// auto play lets the bar run a few seconds (so it can be seen) before locking dead centre
		if (bOk || (bAutoPlay && StepAge > 3.f && FMath::Abs(SyncX - SyncC) < 1.5f)) LockSync();
		break;
	default: break;
	}
}

bool UAlienmonBattleSubsystem::Pressed(std::initializer_list<FKey> Keys) const
{
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	if (!PC) return false;
	for (const FKey& K : Keys) if (PC->WasInputKeyJustPressed(K)) return true;
	return false;
}

// ------------------------------------------------------------------ menus

void UAlienmonBattleSubsystem::OpenMainMenu()
{
	Phase = EPhase::Menu; Sel = 0; StepAge = 0.f;
	DrawMain();
	if (bBagQueued)
	{
		bBagQueued = false; bAutoPlay = false;
		if (QueuedItem.IsNone()) { Sel = 1; Confirm(); }
		else { BagItem = QueuedItem; UseInBattle(QueuedItem, QueuedTarget); }
	}
}

void UAlienmonBattleSubsystem::DrawMain()
{
	if (!Widget) return;
	const int32 Pods = GD->Pods.FindRef(TEXT("stasis")) + GD->Pods.FindRef(TEXT("harmonic")) + GD->Pods.FindRef(TEXT("singularity"));
	Widget->SetMessage(FString::Printf(TEXT("What will %s do?"), *Mine().Species.ToString()));
	int32 Ready = 0; for (const FAlienmonMon& M : GD->Party) Ready += M.HP > 0;
	int32 Items = 0; for (const TPair<FName, int32>& KV : GD->Items) Items += KV.Value;
	Widget->SetMenu(TEXT("ROOK"), { TEXT("Fight"), FString::Printf(TEXT("Bag  (%d items)"), Items), FString::Printf(TEXT("Team  (%d ready)"), Ready), FString::Printf(TEXT("Capture  (%d pods)"), Pods),
		Extras.bImmortal && TurnNo >= Extras.Listen ? TEXT("Listen") : Extras.bLegendary ? TEXT("Back away") : TEXT("Run") }, Sel);
}

void UAlienmonBattleSubsystem::OpenMoves()
{
	Phase = EPhase::Moves; StepAge = 0.f;
	Sel = FMath::Clamp(Sel, 0, Mine().Moves.Num() - 1);
	TArray<FString> L;
	for (int32 i = 0; i < Mine().Moves.Num(); ++i)
	{
		const FAlienmonMoveRow* R = GD->FindMove(Mine().Moves[i]);
		L.Add(R ? FString::Printf(TEXT("%s   %s   %d/%d"), *R->Name, R->Type.IsNone() || R->Type == TEXT("None") ? TEXT("Neutral") : *R->Type.ToString(), Mine().PP[i], R->PP) : Mine().Moves[i].ToString());
	}
	FString Foot;
	if (const FAlienmonMoveRow* R = GD->FindMove(Mine().Moves.IsValidIndex(Sel) ? Mine().Moves[Sel] : NAME_None))
	{
		const float E = R->Power ? GD->Effectiveness(R->Type, Foe.Species) : 1.f;
		Foot = R->Power ? FString::Printf(TEXT("%s  Power %d  Acc %d%s"), *R->Category.ToString(), R->Power, R->Accuracy, E > 1.f ? TEXT("  - super effective") : E < 1.f ? TEXT("  - not very effective") : TEXT(""))
			: FString::Printf(TEXT("Status move  Acc %d"), R->Accuracy);
	}
	if (Widget) Widget->SetMenu(TEXT("FIGHT   (Esc: back)"), L, Sel, Foot);
}

void UAlienmonBattleSubsystem::OpenPods()
{
	Phase = EPhase::Pods; StepAge = 0.f;
	PodChoices.Reset();
	TArray<FString> L;
	for (const FName P : { FName(TEXT("stasis")), FName(TEXT("harmonic")), FName(TEXT("singularity")) })
	{
		const int32 N = GD->Pods.FindRef(P);
		if (N <= 0) continue;
		const FAlienmonPodRow* R = GD->FindPod(P);
		PodChoices.Add(P);
		L.Add(FString::Printf(TEXT("%s  x%d"), R ? *R->Name : *P.ToString(), N));
	}
	if (L.Num() == 0) { if (Widget) Widget->SetMessage(TEXT("Rook is out of pods!")); Phase = EPhase::Menu; return; }
	Sel = FMath::Clamp(Sel, 0, L.Num() - 1);
	const FAlienmonPodRow* R = GD->FindPod(PodChoices[Sel]);
	if (Widget) Widget->SetMenu(TEXT("CAPTURE   (Esc: back)"), L, Sel, R ? R->Description : FString());
}

void UAlienmonBattleSubsystem::OpenSwitch(bool bForced)
{
	Phase = EPhase::Switch; StepAge = 0.f; bForcedSwitch = bForced;
	Sel = FMath::Clamp(Sel, 0, GD->Party.Num() - 1);
	TArray<FString> L;
	for (int32 i = 0; i < GD->Party.Num(); ++i)
	{
		const FAlienmonMon& M = GD->Party[i];
		const FString Tag = M.HP <= 0 ? TEXT("   fainted") : (i == MineIdx && !bForced) ? TEXT("   (out now)") : !M.GuestOf.IsEmpty() ? FString::Printf(TEXT("   (%s's)"), *M.GuestOf) : M.Status.IsNone() ? TEXT("") : TEXT("   ") + M.Status.ToString();
		L.Add(FString::Printf(TEXT("%s  Lv%d  %d/%d%s"), *M.Species.ToString(), M.Level, M.HP, GD->MaxHP(M), *Tag));
	}
	FString Foot;
	if (GD->Party.IsValidIndex(Sel))
	{
		// what its moves would do against this foe
		const FAlienmonMon& M = GD->Party[Sel];
		FString Types; for (const FName& T : GD->TypesOf(M.Species)) Types += (Types.IsEmpty() ? TEXT("") : TEXT(" / ")) + T.ToString();
		float Best = 0.f; for (const FName& Mv : M.Moves) if (const FAlienmonMoveRow* R = GD->FindMove(Mv)) if (R->Power) Best = FMath::Max(Best, GD->Effectiveness(R->Type, Foe.Species));
		Foot = Types + (Best > 1.f ? TEXT("  - has a super-effective move") : TEXT(""));
	}
	if (Widget)
	{
		Widget->SetMessage(bForced ? TEXT("Who goes out next?") : FString::Printf(TEXT("Switch out %s? It costs the turn."), *Mine().Species.ToString()));
		Widget->SetMenu(bForced ? TEXT("TEAM") : TEXT("TEAM   (Esc / Q: back)"), L, Sel, Foot);
	}
}

void UAlienmonBattleSubsystem::SwitchTo(int32 Index)
{
	Phase = EPhase::Steps;
	if (Widget) Widget->SetMenu(TEXT(""), {}, 0);
	const bool bForced = bForcedSwitch;
	bForcedSwitch = false;
	auto GoOut = [this, Index]()
	{
		MineIdx = Index;
		SpawnPartner();
		RefreshHUD();
	};
	if (!bForced)
	{
		Add(FString::Printf(TEXT("Come back, %s!"), *Mine().Species.ToString()), [this]()
		{
			if (Partner) Tween(Partner, 0.01f, 0.4f);
			Mine().Stages.Reset(); Mine().Confused = 0;  // stages and confusion end when it leaves the field
		}, 0.9f);
	}
	Add(TEXT(""), GoOut, 0.f);
	Add(FString::Printf(TEXT("Go, %s!"), *GD->Party[Index].Species.ToString()), [this]() { if (Partner) { Tween(Partner, 1.f, 0.45f); Partner->PlayClip(TEXT("win")); } }, 1.3f);
	if (bForced) Add(TEXT(""), [this]() { OpenMainMenu(); }, 0.f);
	else Add(TEXT(""), [this]() { Turn(INDEX_NONE); }, 0.f);  // the foe gets its move
	StepLeft = 0.f;
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: switch to %s%s"), *GD->Party[Index].Species.ToString(), bForced ? TEXT(" (forced)") : TEXT(""));
}

void UAlienmonBattleSubsystem::OpenBag()
{
	Phase = EPhase::Bag; StepAge = 0.f;
	BagChoices.Reset();
	TArray<FString> L;
	for (const FName& Id : GD->ItemIds())
	{
		const FAlienmonItemRow* R = GD->FindItem(Id);
		if (!R || GD->CountOf(Id) <= 0 || R->Effect == TEXT("jam") || R->Effect == TEXT("pod") || R->Effect == TEXT("key")) continue;
		BagChoices.Add(Id);
		L.Add(FString::Printf(TEXT("%s  x%d"), *R->Name, GD->CountOf(Id)));
	}
	if (L.Num() == 0) { if (Widget) Widget->SetMessage(TEXT("There's nothing in the bag Rook can use now.")); Phase = EPhase::Menu; Sel = 1; return; }
	Sel = FMath::Clamp(Sel, 0, L.Num() - 1);
	const FAlienmonItemRow* R = GD->FindItem(BagChoices[Sel]);
	if (Widget)
	{
		Widget->SetMessage(TEXT("Use which item? It costs the turn."));
		Widget->SetMenu(TEXT("BAG   (Esc: back)"), L, Sel, R ? R->Description : FString());
	}
}

void UAlienmonBattleSubsystem::OpenBagTarget()
{
	Phase = EPhase::BagTarget; StepAge = 0.f;
	Sel = FMath::Clamp(Sel, 0, GD->Party.Num() - 1);
	TArray<FString> L;
	for (int32 i = 0; i < GD->Party.Num(); ++i)
	{
		const FAlienmonMon& M = GD->Party[i];
		const FString Tag = M.HP <= 0 ? TEXT("   fainted") : M.Status.IsNone() ? TEXT("") : TEXT("   ") + M.Status.ToString();
		L.Add(FString::Printf(TEXT("%s  Lv%d  %d/%d%s%s"), *M.Species.ToString(), M.Level, M.HP, GD->MaxHP(M), *Tag, i == MineIdx ? TEXT("   (out now)") : TEXT("")));
	}
	const FAlienmonItemRow* R = GD->FindItem(BagItem);
	if (Widget)
	{
		Widget->SetMessage(FString::Printf(TEXT("Use the %s on which Alienmon?"), R ? *R->Name : *BagItem.ToString()));
		Widget->SetMenu(TEXT("TEAM   (Esc: back)"), L, Sel, R ? R->Description : FString());
	}
}

void UAlienmonBattleSubsystem::UseInBattle(FName Item, int32 Target)
{
	TArray<FString> Out;
	const FName Effect = GD->FindItem(Item) ? GD->FindItem(Item)->Effect : NAME_None;
	if (!GD->UseItem(Item, GD->Party.IsValidIndex(Target) ? &GD->Party[Target] : nullptr, &Foe, Out))
	{
		if (Widget) Widget->SetMessage(FString::Join(Out, TEXT(" ")));  // no effect: choose again, the turn isn't used
		return;
	}
	Phase = EPhase::Steps;
	if (Widget) Widget->SetMenu(TEXT(""), {}, 0);
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: item %s -> %s"), *Item.ToString(), *FString::Join(Out, TEXT(" ")));
	for (int32 i = 0; i < Out.Num(); ++i)
	{
		TFunction<void()> Do = nullptr;
		if (i == 1)
		{
			const bool bOnFoe = Effect == TEXT("tether") || Effect == TEXT("stun");
			Do = [this, bOnFoe, Target]()
			{
				RefreshHUD();
				if (bOnFoe) { if (Wild) Wild->PlayClip(TEXT("hurt")); }
				else if (Partner && (Target == MineIdx || Target == INDEX_NONE)) Partner->PlayClip(TEXT("win"));
			};
		}
		Add(Out[i], Do, 1.2f);
	}
	Add(TEXT(""), [this]() { RefreshHUD(); Turn(INDEX_NONE); }, 0.f);  // the foe gets its move
	StepLeft = 0.f;
}

void UAlienmonBattleSubsystem::Move(int32 Delta)
{
	UAlienmonAudio::UI(this, TEXT("ui_move"), 0.5f);
	const int32 N = Phase == EPhase::Menu ? 5 : Phase == EPhase::Moves ? Mine().Moves.Num() : (Phase == EPhase::Switch || Phase == EPhase::BagTarget) ? GD->Party.Num()
		: Phase == EPhase::Bag ? BagChoices.Num() : PodChoices.Num();
	if (N <= 0) return;
	Sel = (Sel + Delta + N) % N;
	if (Phase == EPhase::Menu) DrawMain();
	else if (Phase == EPhase::Moves) OpenMoves();
	else if (Phase == EPhase::Switch) OpenSwitch(bForcedSwitch);
	else if (Phase == EPhase::Bag) OpenBag();
	else if (Phase == EPhase::BagTarget) OpenBagTarget();
	else OpenPods();
}

void UAlienmonBattleSubsystem::Back()
{
	UAlienmonAudio::UI(this, TEXT("ui_back"), 0.6f);
	if (Phase == EPhase::Switch && bForcedSwitch) return;
	if (Phase == EPhase::BagTarget) { Sel = FMath::Max(0, BagChoices.IndexOfByKey(BagItem)); OpenBag(); return; }
	if (Phase == EPhase::Moves || Phase == EPhase::Pods || Phase == EPhase::Switch || Phase == EPhase::Bag)
	{
		const int32 S = Phase == EPhase::Moves ? 0 : Phase == EPhase::Bag ? 1 : Phase == EPhase::Switch ? 2 : 3;
		OpenMainMenu(); Sel = S; DrawMain();
	}
}

void UAlienmonBattleSubsystem::Confirm()
{
	UAlienmonAudio::UI(this, TEXT("ui_confirm"), 0.6f);
	if (Phase == EPhase::Menu)
	{
		if (Sel == 0)
		{
			// every move out of PP: Struggle
			bool bAny = false; for (int32 P : Mine().PP) bAny |= P > 0;
			if (!bAny) { Phase = EPhase::Steps; if (Widget) Widget->SetMenu(TEXT(""), {}, 0); Turn(-2); return; }
			Sel = 0; OpenMoves();
		}
		else if (Sel == 1) { Sel = 0; OpenBag(); }
		else if (Sel == 2) { Sel = MineIdx; OpenSwitch(false); }
		else if (bTrainer && Sel == 3) { if (Widget) Widget->SetMessage(TEXT("You can't link with another Linker's partner!")); }
		else if (bTrainer) { if (Widget) Widget->SetMessage(TEXT("There's no running from a Linker battle!")); }
		else if (Extras.bLegendary && Sel == 3 && Extras.Syncs <= 0) { if (Widget) Widget->SetMessage(TEXT("The Linker finds no frequency to lock on to.")); }
		else if (Extras.bImmortal && Sel == 4 && TurnNo < Extras.Listen) { if (Widget) Widget->SetMessage(TEXT("There is nowhere to run to. Hold on!")); }
		else if (Extras.bLegendary && Sel == 4)
		{
			Phase = EPhase::Steps;
			if (Widget) Widget->SetMenu(TEXT(""), {}, 0);
			if (Extras.bImmortal)
			{
				Add(TEXT("Rook lowers his Linker, and listens."), [this]() { if (Partner) Partner->PlayClip(TEXT("idle")); }, 2.4f);
				Add(TEXT(""), [this]() { End(EEnd::Won); }, 0.f);
			}
			else { Add(TEXT("Rook backs away, step by step."), nullptr, 1.4f); Add(TEXT(""), [this]() { End(EEnd::Ran); }, 0.f); }
			StepLeft = 0.f;
		}
		else if (Sel == 3) { Sel = 0; OpenPods(); }
		else { Phase = EPhase::Steps; if (Widget) Widget->SetMenu(TEXT(""), {}, 0); TryRun(); }
	}
	else if (Phase == EPhase::Switch)
	{
		if (!GD->Party.IsValidIndex(Sel)) return;
		const FAlienmonMon& M = GD->Party[Sel];
		if (M.HP <= 0) { if (Widget) Widget->SetMessage(FString::Printf(TEXT("%s has fainted and can't fight!"), *M.Species.ToString())); return; }
		if (Sel == MineIdx && !bForcedSwitch) { if (Widget) Widget->SetMessage(FString::Printf(TEXT("%s is already out!"), *M.Species.ToString())); return; }
		SwitchTo(Sel);
	}
	else if (Phase == EPhase::Moves)
	{
		if (!Mine().PP.IsValidIndex(Sel) || Mine().PP[Sel] <= 0) { if (Widget) Widget->SetMessage(TEXT("No PP left for that move!")); return; }
		Phase = EPhase::Steps;
		if (Widget) Widget->SetMenu(TEXT(""), {}, 0);
		Turn(Sel);
	}
	else if (Phase == EPhase::Bag && BagChoices.IsValidIndex(Sel))
	{
		BagItem = BagChoices[Sel];
		if (GD->NeedsTarget(BagItem)) { Sel = MineIdx; OpenBagTarget(); }
		else UseInBattle(BagItem, INDEX_NONE);
	}
	else if (Phase == EPhase::BagTarget && GD->Party.IsValidIndex(Sel)) UseInBattle(BagItem, Sel);
	else if (Phase == EPhase::Pods && PodChoices.IsValidIndex(Sel))
	{
		Phase = EPhase::Steps;
		if (Widget) Widget->SetMenu(TEXT(""), {}, 0);
		ThrowPod(PodChoices[Sel]);
	}
}

// ------------------------------------------------------------------ turns

FAlienmonMon& UAlienmonBattleSubsystem::Mine() { return GD->Party[MineIdx]; }

AAlienmonWildCreature* UAlienmonBattleSubsystem::ActorOf(bool bMine) const { return bMine ? Partner.Get() : Wild.Get(); }

FString UAlienmonBattleSubsystem::NameOf(bool bMine, bool bStart)
{
	if (bMine) return Mine().Species.ToString();
	if (bTrainer) return FString::Printf(TEXT("%s's %s"), *TrainerName, *Foe.Species.ToString());
	if (Extras.bLegendary) return Foe.Species.ToString();
	return FString::Printf(TEXT("%s wild %s"), bStart ? TEXT("The") : TEXT("the"), *Foe.Species.ToString());
}

void UAlienmonBattleSubsystem::Turn(int32 MyMove)
{
	const FName Theirs = FoePick();
	++TurnNo;
	const FName Ours = MyMove == -2 ? Struggle : Mine().Moves.IsValidIndex(MyMove) ? Mine().Moves[MyMove] : NAME_None;
	if (MyMove >= 0 && !GD->bInvincible) Mine().PP[MyMove] = FMath::Max(0, Mine().PP[MyMove] - 1);
	const bool bMineFirst = Ours.IsNone() || GD->BattleStat(Mine(), TEXT("spe")) >= GD->BattleStat(Foe, TEXT("spe"));
	auto Mi = [this, Ours]() { if (!Ours.IsNone()) DoMove(true, Ours); };
	auto Th = [this, Theirs]() { if (Theirs == TrainerHealId) TrainerHeal(); else DoMove(false, Theirs); };
	if (bMineFirst) { Add(TEXT(""), Mi, 0.f); Add(TEXT(""), Th, 0.f); }
	else { Add(TEXT(""), Th, 0.f); Add(TEXT(""), Mi, 0.f); }
	Add(TEXT(""), [this]() { StatusFX(true); StatusFX(false); EndStatus(true); EndStatus(false); }, 0.f);
	Add(TEXT(""), [this]() { AfterTurn(); }, 0.f);
	Phase = EPhase::Steps;
	StepLeft = 0.f;
}

FName UAlienmonBattleSubsystem::WildPick()
{
	FName Best = Struggle; float BestV = -1.f; int32 BestI = INDEX_NONE;
	for (int32 i = 0; i < Foe.Moves.Num(); ++i)
	{
		if (Foe.PP[i] <= 0) continue;
		const FAlienmonMoveRow* R = GD->FindMove(Foe.Moves[i]);
		if (!R) continue;
		const float V = (R->Power ? R->Power * GD->Effectiveness(R->Type, Mine().Species) : 35.f) * Rng.FRandRange(0.7f, 1.3f);
		if (V > BestV) { BestV = V; Best = Foe.Moves[i]; BestI = i; }
	}
	if (BestI != INDEX_NONE) Foe.PP[BestI]--;
	return Best;
}

FName UAlienmonBattleSubsystem::FoePick()
{
	if (!bTrainer) return WildPick();
	const FAlienmonMon& Me = Foe;
	const FAlienmonMon& Them = Mine();
	const float MyFrac = float(Me.HP) / FMath::Max(1, GD->MaxHP(Me));
	const float ThemFrac = float(Them.HP) / FMath::Max(1, GD->MaxHP(Them));
	// expected damage of each move on Rook's partner (no crit, average roll, times the chance to hit)
	auto Expect = [&](const FAlienmonMoveRow* R)
	{
		if (!R || R->Power <= 0) return 0.f;
		const bool bPhys = R->Category == TEXT("Physical");
		const float E = GD->Effectiveness(R->Type, Them.Species);
		if (E <= 0.f) return 0.f;
		const float Stab = GD->TypesOf(Me.Species).Contains(R->Type) ? 1.5f : 1.f;
		const int32 D = FAlienmonBattleMath::Damage(Me.Level, R->Power, GD->BattleStat(Me, bPhys ? TEXT("atk") : TEXT("spa")),
			GD->BattleStat(Them, bPhys ? TEXT("def") : TEXT("spd")), Stab, E, 1.f, 0.925f);
		return D * FMath::Clamp(R->Accuracy * FAlienmonBattleMath::StageMultiplier(Me.Stage(TEXT("acc"))) / 100.f, 0.f, 1.f);
	};
	float BestHit = 0.f;
	for (int32 i = 0; i < Me.Moves.Num(); ++i)
		if (Me.PP[i] > 0) BestHit = FMath::Max(BestHit, Expect(GD->FindMove(Me.Moves[i])));
	// losing and can't finish Rook's partner this turn: a Med Gel
	if (TrHeals > 0 && MyFrac < 0.3f && BestHit < Them.HP)
	{
		TrHeals--;
		return TrainerHealId;
	}
	FName Best = Struggle; float BestV = -1.f; int32 BestI = INDEX_NONE;
	for (int32 i = 0; i < Me.Moves.Num(); ++i)
	{
		if (Me.PP[i] <= 0) continue;
		const FAlienmonMoveRow* R = GD->FindMove(Me.Moves[i]);
		if (!R) continue;
		float V = 0.f;
		if (R->Power > 0)
		{
			const float X = Expect(R);
			V = X >= Them.HP ? 300.f + R->Accuracy : 100.f * X / FMath::Max(1, Them.HP);   // a knockout beats everything
			if (R->Drain > 0.f && MyFrac < 0.6f) V *= 1.2f;
			if (!R->Status.IsNone() && Them.Status.IsNone()) V += 10.f * R->Chance;
		}
		else
		{
			if (!R->Status.IsNone())
				V = R->Status == TEXT("confuse") ? (Them.Confused > 0 ? 0.f : 45.f) : (Them.Status.IsNone() ? 55.f * FMath::Max(R->Chance, 0.3f) : 0.f);
			if (!R->SelfStages.IsEmpty() && R->SelfStages.Contains(TEXT("+")))
			{
				int32 Plus = R->SelfStages.Find(TEXT("+"));
				const int32 Cur = Me.Stage(FName(*R->SelfStages.Left(Plus)));
				V = FMath::Max(V, Cur >= 2 ? 5.f : (MyFrac > 0.6f && TurnNo < 3 ? 50.f : 15.f));   // set up early, while it's safe
			}
			if (!R->FoeStages.IsEmpty()) V = FMath::Max(V, ThemFrac > 0.5f ? 35.f : 10.f);
			if (R->Heal > 0.f) V = MyFrac < 0.45f ? 180.f * (1.f - MyFrac) : 0.f;
			if (ThemFrac < 0.3f && R->Heal <= 0.f) V *= 0.4f;   // close to a knockout: hit instead
		}
		V *= Rng.FRandRange(0.85f, 1.15f);
		if (V > BestV) { BestV = V; Best = Me.Moves[i]; BestI = i; }
	}
	if (BestI != INDEX_NONE) Foe.PP[BestI]--;
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle AI: %s picks %s (score %.0f, best hit %.0f vs HP %d)"), *Me.Species.ToString(), *Best.ToString(), BestV, BestHit, Them.HP);
	return Best;
}

void UAlienmonBattleSubsystem::TrainerHeal()
{
	const int32 H = FMath::Max(1, GD->MaxHP(Foe) / 2);
	Then(FString::Printf(TEXT("%s used a Med Gel on %s!"), *TrainerName, *Foe.Species.ToString()), [this, H]()
	{
		Foe.HP = FMath::Min(GD->MaxHP(Foe), Foe.HP + H);
		if (Wild) { Wild->PlayClip(TEXT("cast")); FAlienmonBattleFX::Puff(GetWorld(), Wild->GetActorLocation() + FVector(0, 0, 40.f), FLinearColor(0.3f, 1.f, 0.6f), FMath::Max(120.f, Wild->HeightCm())); }
		if (AAlienmonNPC* TN = TrainerNPC.Get()) TN->Gesture(TEXT("point"));
		RefreshHUD();
	}, 1.4f);
}

void UAlienmonBattleSubsystem::PickTrainerCounter()
{
	// the remaining partner whose types hit Rook's partner hardest and take the least back moves up next
	const TArray<FName> TheirTypes = GD->TypesOf(Mine().Species);
	int32 BestJ = TrIdx + 1; float BestS = -1.f;
	for (int32 j = TrIdx + 1; j < TrTeam.Num(); ++j)
	{
		const FName C = TrTeam[j].Key;
		float Off = 1.f, Def = 1.f;
		for (const FName T : GD->TypesOf(C)) Off = FMath::Max(Off, GD->Effectiveness(T, Mine().Species));
		for (const FName T : TheirTypes) Def = FMath::Max(Def, GD->Effectiveness(T, C));
		const float S = Off / FMath::Max(0.25f, Def) + TrTeam[j].Value * 0.01f;
		if (S > BestS) { BestS = S; BestJ = j; }
	}
	if (BestJ != TrIdx + 1) TrTeam.Swap(TrIdx + 1, BestJ);
}

void UAlienmonBattleSubsystem::StatusFX(bool bMine)
{
	const FAlienmonMon& M = bMine ? Mine() : Foe;
	AAlienmonWildCreature* A = ActorOf(bMine);
	if (!A || M.HP <= 0) return;
	const FVector At = A->GetActorLocation();
	const float H = A->HeightCm();
	if (M.Status == TEXT("burn")) FAlienmonBattleFX::Hit(GetWorld(), At, H * 0.7f, TEXT("Plasma"), false);
	else if (M.Status == TEXT("poison")) FAlienmonBattleFX::Puff(GetWorld(), At + FVector(0, 0, H * 0.5f), FLinearColor(0.45f, 1.f, 0.25f), FMath::Max(80.f, H * 0.8f));
	else if (M.Status == TEXT("shock")) FAlienmonBattleFX::Hit(GetWorld(), At, H * 0.8f, TEXT("Volt"), false);
	else if (M.Status == TEXT("freeze")) FAlienmonBattleFX::Puff(GetWorld(), At + FVector(0, 0, H * 0.4f), FLinearColor(0.6f, 0.9f, 1.f), FMath::Max(100.f, H));
	if (M.Confused > 0) FAlienmonBattleFX::Puff(GetWorld(), At + FVector(0, 0, H * 1.05f), FLinearColor(0.75f, 0.45f, 1.f), FMath::Max(50.f, H * 0.4f));
}

void UAlienmonBattleSubsystem::DoMove(bool bMine, FName MoveId)
{
	FAlienmonMon& A = bMine ? Mine() : Foe;
	FAlienmonMon& D = bMine ? Foe : Mine();
	if (A.HP <= 0 || D.HP <= 0) return;
	const FString AN = NameOf(bMine), DN = NameOf(!bMine);
	AAlienmonWildCreature* AA = ActorOf(bMine);
	AAlienmonWildCreature* DA = ActorOf(!bMine);

	// statuses that can stop a move
	if (A.Status == TEXT("freeze"))
	{
		if (Rng.FRand() < 0.25f) { A.Status = NAME_None; Then(AN + TEXT(" thawed out!"), [this]() { RefreshHUD(); }); }
		else { Then(AN + TEXT(" is frozen solid!")); return; }
	}
	if (A.Status == TEXT("shock") && Rng.FRand() < 0.25f) { Then(AN + TEXT(" is shocked and can't move!")); return; }
	if (A.Confused > 0)
	{
		A.Confused--;
		if (Rng.FRand() < 0.33f)
		{
			const int32 Self = FMath::Max(1, GD->MaxHP(A) / 8);
			Then(AN + TEXT(" is confused and hurt itself!"), [this, bMine, Self, AA]() { FAlienmonMon& M = bMine ? Mine() : Foe; if (!(bMine && GD->bInvincible)) M.HP = FMath::Max(0, M.HP - Self); if (AA) AA->PlayClip(TEXT("hurt")); RefreshHUD(); });
			return;
		}
	}

	const FAlienmonMoveRow* R = GD->FindMove(MoveId);
	if (!R) return;
	const bool bPhys = R->Category == TEXT("Physical");
	const FName Clip = R->Category == TEXT("Physical") ? (R->Power >= 70 ? FName(TEXT("atk2")) : FName(TEXT("atk"))) : FName(TEXT("cast"));
	const FName MoveType = R->Type;
	Then(FString::Printf(TEXT("%s used %s!"), *AN, *R->Name), [this, AA, DA, Clip, MoveType, bPhys, bMine]()
	{
		if (AA) { AA->PlayClip(Clip); AA->StrikePose(bPhys ? 1 : 2); CloseLeft = 1.9f; FAlienmonBattleFX::Charge(GetWorld(), AA->GetActorLocation(), AA->HeightCm(), MoveType); }
		// physical moves rush in and back; special moves rear back and rise a little while they charge
		if (AA && DA)
		{
			const FVector To = (DA->GetActorLocation() - AA->GetActorLocation()) * FVector(1, 1, 0);
			const float Gap = To.Size();
			const FVector Dir = To.GetSafeNormal();
			// physical: hold still through the clip's wind-up (~30% of it), then accelerate and hit at full speed (AnimationCraft.md -
			// strikes are slow out of the anticipation and fastest at contact; the old ease-out started fast and arrived soft)
			if (bPhys) Nudge(AA, Dir * FMath::Clamp(Gap - 140.f - 0.3f * (AA->HeightCm() + DA->HeightCm()), 0.f, Gap * 0.6f), 0.22f, 0.2f, 0.4f, 0.2f, true);
			else Nudge(AA, -Dir * 30.f + FVector(0, 0, FMath::Clamp(AA->HeightCm() * 0.15f, 10.f, 40.f)), 0.25f, 0.45f, 0.35f);
		}
		// the one giving orders: Rook points his partner at the foe, a trainer points theirs at Rook's
		if (bMine) { if (AAlienmonPlayerCharacter* RC = RookChar()) RC->PlayMove(bPhys ? TEXT("command") : TEXT("blast")); }   // special moves: Rook throws an energy blast with his partner
		else if (AAlienmonNPC* TN = TrainerNPC.Get()) TN->Gesture(TEXT("point"));
		UAlienmonAudio::TypeSfx(this, MoveType, false);
		// special moves fly across
		if (!bPhys && AA && DA) FAlienmonBattleFX::Projectile(GetWorld(), AA->GetActorLocation() + FVector(0, 0, AA->HeightCm() * 0.6f), DA->GetActorLocation() + FVector(0, 0, DA->HeightCm() * 0.5f), MoveType, nullptr);
	}, 0.55f);

	// accuracy (the user's accuracy stage)
	if (Rng.FRand() * 100.f > R->Accuracy * FAlienmonBattleMath::StageMultiplier(A.Stage(TEXT("acc"))))
	{
		Then(TEXT("It missed!"), [this, DA]() { if (DA) { DA->PlayClip(TEXT("dodge")); PopText(DA, TEXT("MISS"), FColor(200, 200, 210), 0.8f); } }, 1.0f);
		return;
	}

	TArray<FString> After;
	if (R->Power > 0)
	{
		const float Atk = GD->BattleStat(A, bPhys ? TEXT("atk") : TEXT("spa"));
		const float Def = GD->BattleStat(D, bPhys ? TEXT("def") : TEXT("spd"));
		const float E = GD->Effectiveness(R->Type, D.Species);
		const float Stab = GD->TypesOf(A.Species).Contains(R->Type) ? 1.5f : 1.f;
		const float Crit = Rng.FRand() < FAlienmonBattleMath::CritChance(R->HighCrit != 0) ? 1.5f : 1.f;
		const int32 Dmg = FAlienmonBattleMath::Damage(A.Level, R->Power, Atk, Def, Stab, E, Crit, Rng.FRandRange(0.85f, 1.f));
		const bool bBig = Crit > 1.f || E > 1.f;
		FString First = Crit > 1.f ? TEXT("A critical hit!") : E > 1.f ? TEXT("It's super effective!") : E < 1.f ? TEXT("It's not very effective...") : TEXT("");
		if (Crit > 1.f && E > 1.f) After.Add(TEXT("It's super effective!"));
		if (Crit > 1.f && E < 1.f) After.Add(TEXT("It's not very effective..."));
		const FName MoveTypeHit = R->Type;
		const bool bCrit = Crit > 1.f, bWeak = E < 1.f;
		Then(First, [this, bMine, Dmg, AA, DA, bBig, bCrit, bWeak, MoveTypeHit]()
		{
			FAlienmonMon& T = bMine ? Foe : Mine();
			const float Share = float(Dmg) / FMath::Max(1, GD->MaxHP(T));
			if (!(!bMine && GD->bInvincible)) T.HP = FMath::Max(0, T.HP - Dmg);   // tester: Rook's side takes no damage
			if (DA) { DA->PlayClip(TEXT("hurt")); FAlienmonBattleFX::Hit(GetWorld(), DA->GetActorLocation(), DA->HeightCm(), MoveTypeHit, bBig); }
			// the hit lands: freeze a beat, knock back by how hard it was, shake the camera, show the number
			if (DA)
			{
				const FVector Dir = AA ? ((DA->GetActorLocation() - AA->GetActorLocation()) * FVector(1, 1, 0)).GetSafeNormal() : -DA->GetActorForwardVector();
				const float K = FMath::Clamp(Share * 3.f, 0.4f, 1.5f) * (bBig ? 85.f : 45.f);
				Nudge(DA, Dir * K, 0.06f, 0.12f, 0.5f);
				HitStop(bBig ? 0.13f : 0.06f);
				Shake = FMath::Max(Shake, (bBig ? 14.f : 5.f) + 12.f * FMath::Min(Share, 1.f));
				if (bCrit) ZoomPunch = 0.14f;
				PopText(DA, FString::Printf(TEXT("%d"), Dmg), bCrit ? FColor(255, 90, 60) : bBig ? FColor(255, 210, 60) : bWeak ? FColor(170, 170, 180) : FColor::White,
					bCrit ? 1.5f : bBig ? 1.25f : 1.f);
			}
			UAlienmonAudio::TypeSfx(this, MoveTypeHit, true);
			RefreshHUD();
			UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: %s took %d (HP %d)"), *T.Species.ToString(), Dmg, T.HP);
		}, First.IsEmpty() ? 0.8f : 1.1f);
		if (R->Drain > 0.f)
		{
			const int32 H = FMath::FloorToInt(Dmg * R->Drain);
			Then(AN + TEXT(" drained some energy."), [this, bMine, H]() { FAlienmonMon& M = bMine ? Mine() : Foe; M.HP = FMath::Min(GD->MaxHP(M), M.HP + H); RefreshHUD(); });
		}
	}
	for (const FString& S : After) Then(S);
	if (R->Heal > 0.f)
	{
		const int32 H = FMath::FloorToInt(GD->MaxHP(A) * R->Heal);
		Then(AN + TEXT(" recovered health!"), [this, bMine, H]() { FAlienmonMon& M = bMine ? Mine() : Foe; M.HP = FMath::Min(GD->MaxHP(M), M.HP + H); RefreshHUD(); });
	}
	// status and stat stages (rolled now, applied in order; skipped if the target faints from the hit)
	const bool bEffect = Rng.FRand() < R->Chance;
	if (!R->Status.IsNone() && bEffect)
	{
		const FName St = R->Status;
		Then(TEXT(""), [this, bMine, St, DN]()
		{
			FAlienmonMon& T = bMine ? Foe : Mine();
			if (T.HP <= 0 || (!bMine && GD->bInvincible)) return;
			if (St == TEXT("confuse")) { T.Confused = Rng.RandRange(2, 4); Then(DN + TEXT(" became confused!"), [this, bMine]() { StatusFX(!bMine); RefreshHUD(); }); }
			else if (T.Status.IsNone()) { T.Status = St; Then(FString::Printf(TEXT("%s was %s!"), *DN, *StatusWord(St)), [this, bMine]() { StatusFX(!bMine); RefreshHUD(); }); }
		}, 0.f);
	}
	for (int32 Who = 0; Who < 2 && bEffect; ++Who)
	{
		const FString& Spec = Who == 0 ? R->SelfStages : R->FoeStages;
		if (Spec.IsEmpty()) continue;
		TArray<FString> Parts; Spec.ParseIntoArray(Parts, TEXT("|"));
		for (const FString& P : Parts)
		{
			int32 Sign = P.Find(TEXT("+")); if (Sign == INDEX_NONE) Sign = P.Find(TEXT("-"));
			if (Sign == INDEX_NONE) continue;
			const FString Key = P.Left(Sign); const int32 V = FCString::Atoi(*P.Mid(Sign));
			const bool bOnSelf = Who == 0;
			const FString Nm = bOnSelf ? AN : DN;
			Then(TEXT(""), [this, bMine, bOnSelf, Key, V, Nm]()
			{
				FAlienmonMon& T = (bMine == bOnSelf) ? Mine() : Foe;
				if (T.HP <= 0) return;
				int32& S = T.Stages.FindOrAdd(FName(*Key));
				S = FMath::Clamp(S + V, -6, 6);
				Then(FString::Printf(TEXT("%s's %s %s"), *Nm, *StatWord(Key), V > 0 ? (V > 1 ? TEXT("rose sharply!") : TEXT("rose!")) : (V < -1 ? TEXT("fell sharply!") : TEXT("fell!"))));
			}, 0.f);
		}
	}
	if (R->Struggle)
	{
		const int32 Rc = FMath::Max(1, GD->MaxHP(A) / 4);
		Then(AN + TEXT(" is hurt by recoil!"), [this, bMine, Rc]() { FAlienmonMon& M = bMine ? Mine() : Foe; if (!(bMine && GD->bInvincible)) M.HP = FMath::Max(0, M.HP - Rc); RefreshHUD(); });
	}
}

void UAlienmonBattleSubsystem::EndStatus(bool bMine)
{
	FAlienmonMon& M = bMine ? Mine() : Foe;
	if (M.HP <= 0 || (M.Status != TEXT("burn") && M.Status != TEXT("poison"))) return;
	const int32 D = FMath::Max(1, GD->MaxHP(M) / (M.Status == TEXT("burn") ? 16 : 8));
	Then(FString::Printf(TEXT("%s is hurt by its %s!"), *NameOf(bMine), *M.Status.ToString()), [this, bMine, D]()
	{
		FAlienmonMon& T = bMine ? Mine() : Foe; if (!(bMine && GD->bInvincible)) T.HP = FMath::Max(0, T.HP - D);
		if (AAlienmonWildCreature* A = ActorOf(bMine)) A->PlayClip(TEXT("hurt"));
		RefreshHUD();
	});
}

void UAlienmonBattleSubsystem::AfterTurn()
{
	if (Extras.bImmortal && Foe.HP <= GD->MaxHP(Foe) / 2)
	{
		Foe.Status = NAME_None;
		Then(FString::Printf(TEXT("%s's wounds close as if they had never been."), *NameOf(false)), [this]()
		{
			Foe.HP = GD->MaxHP(Foe);
			if (Wild) { Wild->PlayClip(TEXT("cast")); FAlienmonBattleFX::Puff(GetWorld(), Wild->GetActorLocation() + FVector(0, 0, Wild->HeightCm() * 0.5f), FLinearColor(0.5f, 0.2f, 1.f), FMath::Max(150.f, Wild->HeightCm() * 1.5f)); }
			RefreshHUD();
		}, 1.8f);
		Then(TEXT(""), [this]() { AfterTurn(); }, 0.f);
		return;
	}
	if (Extras.bYieldLast && bTrainer && TrIdx + 1 >= TrTeam.Num() && Foe.HP <= GD->MaxHP(Foe) / 4 && Mine().HP > 0)
	{
		Foe.HP = FMath::Max(1, Foe.HP);
		RefreshHUD();
		TrainerBeaten(true);
		return;
	}
	if (Foe.HP <= 0) { Win(); return; }
	if (Mine().HP <= 0) { MineFainted(); return; }
	OpenMainMenu();
}

// ------------------------------------------------------------------ outcomes

void UAlienmonBattleSubsystem::Win()
{
	const bool bLastFoe = !bTrainer || TrIdx + 1 >= TrTeam.Num();
	Then(NameOf(false) + TEXT(" fainted!"), [this, bLastFoe]()
	{
		if (bLastFoe)
		{
			if (AAlienmonPlayerCharacter* RC = RookChar()) RC->PlayMove(TEXT("cheer"));
			if (AAlienmonNPC* TN = TrainerNPC.Get())   // the beaten trainer shrugs it off, sulks or rants
			{
				static const TCHAR* Lose[] = { TEXT("shrug"), TEXT("cry"), TEXT("angry"), TEXT("facepalm") };
				TN->Gesture(Lose[FMath::RandRange(0, 3)]);
			}
		}
		if (Wild) { Wild->PlayClip(TEXT("faint"), false, true); FAlienmonBattleFX::Puff(GetWorld(), Wild->GetActorLocation() + FVector(0, 0, 20.f), FLinearColor(0.5f, 0.45f, 0.6f), FMath::Max(100.f, Wild->HeightCm())); }
		FTimerHandle H; GetWorld()->GetTimerManager().SetTimer(H, FTimerDelegate::CreateWeakLambda(this, [this]() { if (Wild) Tween(Wild, 0.01f, 0.5f); }), 0.9f, false);
		if (Partner) Partner->PlayClip(TEXT("win"));
	}, 1.8f);
	const int32 XP = FAlienmonBattleMath::XPYield(Foe.Level);
	Then(FString::Printf(TEXT("%s gained %d XP!"), *Mine().Species.ToString(), XP), [this, XP]()
	{
		TArray<FString> Out;
		GD->GainXP(Mine(), XP, Out);
		RefreshHUD();
		for (const FString& S : Out)
		{
			if (S.Contains(TEXT(" evolved into ")))
				Then(S, [this]() { SpawnPartner(); if (Partner) { Tween(Partner, 1.f, 0.6f); Partner->PlayClip(TEXT("win")); } RefreshHUD(); }, 2.4f);
			else if (S.Contains(TEXT(" is evolving!")))
				Then(S, [this]() { if (Partner) { Tween(Partner, 1.25f, 0.8f); Partner->PlayClip(TEXT("cast")); } }, 2.2f);
			else Then(S, [this]() { RefreshHUD(); }, 1.4f);
		}
	}, 1.3f);
	if (bTrainer && TrIdx + 1 < TrTeam.Num())
	{
		PickTrainerCounter();
		// the trainer's next partner
		Add(TEXT(""), [this]()
		{
			TrIdx++;
			Foe = GD->MakeMon(TrTeam[TrIdx].Key, TrTeam[TrIdx].Value, Rng);
			GD->MarkSeen(Foe.Species);
			if (Wild) Wild->Destroy();
			Wild = SpawnFoe(Foe.Species);
			if (Wild) Wild->SetActorScale3D(FVector(0.01f));
			RefreshHUD();
		}, 0.f);
		Add(FString::Printf(TEXT("%s sent out %s!"), *TrainerName, *TrTeam[TrIdx + 1].Key.ToString()), [this]() { if (Wild) { Tween(Wild, 1.f, 0.45f); Wild->PlayClip(TEXT("cast")); } }, 1.4f);
		QueueHook(TrTeam[TrIdx + 1].Key);
		Add(TEXT(""), [this]() { OpenMainMenu(); }, 0.f);
		return;
	}
	if (bTrainer) { TrainerBeaten(false); return; }
	const int32 Dust = 20 + 6 * Foe.Level;  // the web game's wild-battle reward
	Add(FString::Printf(TEXT("Rook gathered %d Stardust."), Dust), [this, Dust]() { GD->Stardust += Dust; }, 1.2f);
	Add(TEXT(""), [this]() { End(EEnd::Won); }, 0.f);
}

void UAlienmonBattleSubsystem::TrainerBeaten(bool bYielded)
{
	if (bYielded)
	{
		Add(FString::Printf(TEXT("%s raises a hand. The battle stops."), *TrainerName), [this]()
		{
			if (AAlienmonPlayerCharacter* RC = RookChar()) RC->PlayMove(TEXT("cheer"));
			if (AAlienmonNPC* TN = TrainerNPC.Get()) TN->Gesture(TEXT("wave"));
		}, 2.2f);
		Add(FString::Printf(TEXT("%s yields!"), *TrainerName), nullptr, 1.5f);
	}
	else Add(FString::Printf(TEXT("%s was defeated!"), *TrainerName), nullptr, 1.5f);
	Add(TrPrize > 0 ? FString::Printf(TEXT("Rook won %d Stardust!"), TrPrize) : FString(), [this]() { GD->Stardust += TrPrize; GD->SetFlag(TEXT("trainer"), TrainerId); }, TrPrize > 0 ? 1.4f : 0.f);
	if (!OnTrainerEnd) Add(FString::Printf(TEXT("%s: You two really listen to each other. Good battle!"), *TrainerName), nullptr, 2.2f);  // story battles have their own words
	Add(TEXT(""), [this]() { End(EEnd::Won); }, 0.f);
}

void UAlienmonBattleSubsystem::MineFainted()
{
	Then(FString::Printf(TEXT("%s fainted!"), *Mine().Species.ToString()), [this]()
	{
		if (Partner) Partner->PlayClip(TEXT("faint"), false, true);
		FTimerHandle H; GetWorld()->GetTimerManager().SetTimer(H, FTimerDelegate::CreateWeakLambda(this, [this]() { if (Partner) Tween(Partner, 0.01f, 0.4f); }), 0.9f, false);
	}, 1.8f);
	const int32 Next = GD->LeadIndex();
	if (Next != INDEX_NONE)
	{
		Then(TEXT(""), [this, Next]() { Sel = Next; OpenSwitch(true); }, 0.f);
		return;
	}
	Then(TEXT("Rook has no Alienmon left who can fight..."), [this]() { if (AAlienmonNPC* TN = TrainerNPC.Get()) TN->Gesture(TEXT("cheer")); }, 1.8f);
	if ((bTrainer || Extras.bLegendary) && OnTrainerEnd)  // story and side-quest battles can be lost: their own scene follows
	{
		Then(TEXT(""), [this]() { GD->HealAll(); End(EEnd::Lost); }, 0.f);
		return;
	}
	const int32 Lost = GD->Stardust / 4;  // the web game: a lost battle costs a quarter of the purse
	Then(FString::Printf(TEXT("He dropped %d Stardust and hurried back to the Recovery Bay. Everyone was taken care of."), Lost), [this, Lost]()
	{
		GD->Stardust -= Lost;
		if (Wild) Wild->PlayClip(TEXT("win"));
	}, 2.2f);
	Then(TEXT(""), [this]() { GD->HealAll(); End(EEnd::Lost); }, 0.f);
}

void UAlienmonBattleSubsystem::TryRun()
{
	Runs++;
	const bool bOk = FAlienmonBattleMath::RunSucceeds(GD->BattleStat(Mine(), TEXT("spe")), GD->BattleStat(Foe, TEXT("spe")), Runs, Rng.RandRange(0, 255));
	if (bOk) { Add(TEXT("Got away safely!"), nullptr, 1.2f); Add(TEXT(""), [this]() { End(EEnd::Ran); }, 0.f); }
	else { Add(TEXT("Couldn't get away!"), nullptr, 1.2f); Add(TEXT(""), [this]() { Turn(INDEX_NONE); }, 0.f); }
	StepLeft = 0.f;
}

void UAlienmonBattleSubsystem::ThrowPod(FName Pod)
{
	GD->Pods.FindOrAdd(Pod) = FMath::Max(0, GD->Pods.FindRef(Pod) - 1);
	const FAlienmonPodRow* R = GD->FindPod(Pod);
	SyncPod = Pod;
	const FString PodName = R ? R->Name : Pod.ToString();
	Add(FString::Printf(TEXT("Rook throws a %s!"), *PodName), [this]() { if (Wild) Tween(Wild, 0.75f, 0.4f); }, 1.2f);
	Add(TEXT(""), [this, R, PodName]()
	{
		UAlienmonSpeciesData* S = GD->FindSpecies(Foe.Species);
		const float Rarity = S ? FAlienmonBattleMath::RarityFactor(S->Rarity, S->Stage) : 1.f;
		SyncW = FAlienmonBattleMath::SyncZoneWidth(float(Foe.HP) / FMath::Max(1, GD->MaxHP(Foe)), !Foe.Status.IsNone(), R ? R->CatchMultiplier : 1.f, Rarity);
		SyncC = 10.f + SyncW * 0.5f + Rng.FRand() * (140.f - SyncW);
		SyncSpeed = FAlienmonBattleMath::SyncSpeed(Foe.Level, R ? R->SyncSpeed : 1.f);
		SyncX = 10.f; SyncDir = 1.f;
		Phase = EPhase::Sync;
		StepAge = 0.f;
		UAlienmonAudio::Sfx(this, TEXT("sfx_stasis_field"));
		if (Widget)
		{
			Widget->SetMessage(FString::Printf(TEXT("Tune the Linker to %s's frequency!"), *NameOf(false, false)));
			Widget->ShowSync(true, FString::Printf(TEXT("LINKER SYNC  -  %s"), *PodName));
			Widget->SetSync(SyncX, SyncC, SyncW);
		}
	}, 0.f);
	StepLeft = 0.f;
}

void UAlienmonBattleSubsystem::LockSync()
{
	Phase = EPhase::Steps;
	if (Widget) Widget->ShowSync(false);
	const float Dist = FMath::Abs(SyncX - SyncC);
	UAlienmonSpeciesData* S = GD->FindSpecies(Foe.Species);
	const float Chance = FAlienmonBattleMath::SyncCatchChance(Dist, SyncW, S && S->Rarity == TEXT("signature"));
	const bool bLocked = Extras.bLegendary ? Dist <= FMath::Max(2.f, SyncW * 0.5f) : Rng.FRand() < Chance;
	if (Extras.bLegendary && bLocked) ++SyncsDone;
	const bool bCaught = bLocked && (!Extras.bLegendary || SyncsDone >= Extras.Syncs);   // a legendary takes several locks, one a turn
	const FString Tier = Dist <= 2.f ? TEXT("Perfect Sync!") : Dist <= SyncW * 0.5f ? TEXT("Signal locked!") : TEXT("The signal slipped...");
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: sync dist %.1f zone %.1f chance %.2f -> %s"), Dist, SyncW, Chance, bCaught ? TEXT("caught") : TEXT("free"));
	Add(Tier + TEXT("  Transfer beam fired!"), [this]()
	{
		if (AAlienmonPlayerCharacter* RC = RookChar()) RC->PlayMove(TEXT("capture"));   // Rook pushes the beam out with both hands
		const APawn* Rook = GetWorld()->GetFirstPlayerController() ? GetWorld()->GetFirstPlayerController()->GetPawn() : nullptr;
		if (Rook && Wild) FAlienmonBattleFX::Projectile(GetWorld(), Rook->GetActorLocation() + FVector(0, 0, 40.f), Wild->GetActorLocation() + FVector(0, 0, Wild->HeightCm() * 0.5f), TEXT("Sonic"),
			[this]() { if (Wild) FAlienmonBattleFX::Puff(GetWorld(), Wild->GetActorLocation() + FVector(0, 0, Wild->HeightCm() * 0.5f), FLinearColor(0.35f, 1.f, 0.9f), FMath::Max(120.f, Wild->HeightCm() * 1.5f)); });
	}, 1.2f);
	const int32 Hums = bCaught ? 3 : Rng.RandRange(0, 2);
	for (int32 i = 0; i < Hums; ++i) Add(TEXT("...the beam holds..."), [this, i]() { if (Wild) Tween(Wild, i % 2 ? 0.8f : 0.68f, 0.3f); }, 0.7f);
	if (bCaught)
	{
		Add(TEXT(""), [this]()
		{
			if (Wild) Tween(Wild, 0.01f, 0.8f);
			if (Widget) Widget->ShowBanner(TEXT("PARTNER CONFIRMED"), FLinearColor(0.35f, 1.f, 0.9f));
		}, 1.2f);
		const bool bRoom = GD->Party.Num() < UAlienmonGameData::MaxParty;
		Add(NameOf(false) + (bRoom ? TEXT(" joined Rook's team!") : TEXT(" was caught!")), [this, bRoom]()
		{
			FAlienmonMon C = Foe; C.Status = NAME_None; C.Confused = 0; C.Stages.Reset();
			GD->LogCatch(C.Species);
			if (Partner) Partner->PlayClip(TEXT("win"));
			if (bRoom) { GD->Party.Add(C); return; }
			GD->Box.Add(C);
			Then(FString::Printf(TEXT("The team is full, so %s went to the Box."), *C.Species.ToString()), nullptr, 1.6f);
		}, 1.8f);
		Add(TEXT(""), [this]() { End(EEnd::Caught); }, 0.f);
	}
	else
	{
		if (bLocked) Add(FString::Printf(TEXT("The link holds a little longer... (%d of %d)"), SyncsDone, Extras.Syncs), [this]() { if (Wild) { Tween(Wild, 1.f, 0.3f); Wild->PlayClip(TEXT("cast")); } }, 1.8f);
		else Add(FString::Printf(TEXT("%s broke the signal!"), *NameOf(false)), [this]() { if (Wild) { Tween(Wild, 1.f, 0.3f); Wild->PlayClip(TEXT("cast")); } }, 1.4f);
		Add(TEXT(""), [this]() { Turn(INDEX_NONE); }, 0.f);
	}
	StepLeft = 0.f;
}

void UAlienmonBattleSubsystem::End(EEnd How)
{
	Phase = EPhase::None;
	Queue.Reset();
	SettleNudges();
	HitStopLeft = 0.f;
	for (AActor* A : { (AActor*)Partner, (AActor*)Wild }) if (A) A->CustomTimeDilation = 1.f;
	if (AAlienmonNPC* TN = TrainerNPC.Get()) TN->Gesture(NAME_None);
	UWorld* World = GetWorld();
	APlayerController* PC = World->GetFirstPlayerController();
	if (Widget) { Widget->RemoveFromParent(); Widget = nullptr; }
	if (Partner) { Partner->Destroy(); Partner = nullptr; }
	if (PC && PC->GetPawn())
	{
		PC->SetViewTargetWithBlend(PC->GetPawn(), 0.6f, VTBlend_EaseInOut, 2.f);
		PC->GetPawn()->EnableInput(PC);
	}
	if (Cam) { Cam->SetLifeSpan(1.f); Cam = nullptr; }
	if (AAlienmonNPC* TN = Cast<AAlienmonNPC>(TrainerNPC.Get())) TN->SetTalking(false, nullptr);
	for (TWeakObjectPtr<AActor>& G : HiddenGrass) if (AActor* A = G.Get()) A->SetActorHiddenInGame(false);
	HiddenGrass.Reset();
	for (FAlienmonMon& M : GD->Party) { M.Stages.Reset(); M.Confused = 0; }
	GD->Party.RemoveAll([](const FAlienmonMon& M) { return !M.GuestOf.IsEmpty(); });
	MineIdx = 0;
	bLastCaught = How == EEnd::Caught;
	const bool bLegend = Extras.bLegendary;
	Extras = FAlienmonBattleExtras();
	OnHook = nullptr;
	if (Wild && (bTrainer || bLegend)) { Wild->Destroy(); Wild = nullptr; }
	if (Wild)
	{
		UAlienmonWildlifeSubsystem* WL = World->GetSubsystem<UAlienmonWildlifeSubsystem>();
		if ((How == EEnd::Won || How == EEnd::Caught) && WL) WL->RemoveCreature(Wild);
		else { Wild->SetActorScale3D(FVector(1.f)); Wild->SetBattleMode(false); Wild->BlockBattleFor(How == EEnd::Lost ? 12.f : 6.f); }
		Wild = nullptr;
	}
	GD->SaveToSlot(World);
	static const TCHAR* Names[] = { TEXT("ran"), TEXT("won"), TEXT("caught"), TEXT("lost") };
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle end: %s (team %d)%s"), Names[(int32)How], GD->Party.Num(), bTrainer ? *(TEXT(" vs ") + TrainerName) : TEXT(""));
	const bool bWasTrainer = bTrainer;
	bTrainer = false;
	const bool bStory = (bWasTrainer || bLegend) && OnTrainerEnd;
	if (bStory) { TFunction<void(bool)> F = MoveTemp(OnTrainerEnd); OnTrainerEnd = nullptr; F(How == EEnd::Won || How == EEnd::Caught); }
	// the web game: losing everything sends Rook back to the last Recovery Bay (story battles play their own scene instead)
	if (How == EEnd::Lost && !bStory) ReturnToBay();
}

void UAlienmonBattleSubsystem::ReturnToBay()
{
	UWorld* World = GetWorld();
	APlayerController* PC = World->GetFirstPlayerController();
	APawn* Rook = PC ? PC->GetPawn() : nullptr;
	UAlienmonPortalSubsystem* PS = World->GetSubsystem<UAlienmonPortalSubsystem>();
	if (!Rook || !GD) return;
	const FName Here(*UGameplayStatics::GetCurrentLevelName(World, true));
	if (GD->RespawnMap == Here && !GD->RespawnAt.IsZero())
	{
		if (PC->PlayerCameraManager) PC->PlayerCameraManager->StartCameraFade(1.f, 0.f, 1.2f, FLinearColor::Black, false, false);
		Rook->TeleportTo(GD->RespawnAt, Rook->GetActorRotation());
		UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: back to the Recovery Bay at %s"), *GD->RespawnAt.ToString());
		return;
	}
	// never healed at a nurse on this map yet: the map's own Recovery Bay, if it has one
	for (const TCHAR* Row : { TEXT("recoveryBay"), TEXT("door.recoveryBay") })
		if (PS && PS->TravelTo(FName(Row))) { UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: back to %s"), Row); return; }
	UE_LOG(LogAlienmonBattle, Log, TEXT("[Claude] battle: no Recovery Bay here - the team rests in place"));
}

// ------------------------------------------------------------------ presentation

void UAlienmonBattleSubsystem::RefreshHUD()
{
	if (!Widget || !GD) return;
	// status tags on the HP bars: BRN / PSN / SHK / FRZ, CNF while confused
	auto St = [](const FAlienmonMon& X)
	{
		FString T = X.Status == TEXT("burn") ? TEXT("BRN") : X.Status == TEXT("poison") ? TEXT("PSN") : X.Status == TEXT("shock") ? TEXT("SHK")
			: X.Status == TEXT("freeze") ? TEXT("FRZ") : X.Status.IsNone() ? TEXT("") : X.Status.ToString().ToUpper();
		if (X.Confused > 0) T += T.IsEmpty() ? TEXT("CNF") : TEXT(" CNF");
		return T;
	};
	Widget->SetFoe(Foe.Species.ToString(), Foe.Level, Foe.HP, GD->MaxHP(Foe), St(Foe));
	const FAlienmonMon& M = Mine();
	const int32 X0 = FAlienmonBattleMath::XPForLevel(M.Level), X1 = FAlienmonBattleMath::XPForLevel(M.Level + 1);
	Widget->SetMine(M.Species.ToString(), M.Level, M.HP, GD->MaxHP(M), St(M), float(M.XP - X0) / FMath::Max(1, X1 - X0));
}

void UAlienmonBattleSubsystem::Tween(AActor* A, float ToScale, float Dur)
{
	if (!A) return;
	Tweens.RemoveAll([A](const FTween& T) { return T.A.Get() == A; });
	FTween T; T.A = A; T.From = A->GetActorScale3D().X; T.To = ToScale; T.Dur = Dur;
	Tweens.Add(T);
}

// ------------------------------------------------------------------ console

static FAutoConsoleCommandWithWorldAndArgs GBattleNearest(TEXT("AlienmonBattleNearest"), TEXT("Start a battle with the nearest wild Alienmon (optional species name)"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		UAlienmonBattleSubsystem* B = World ? World->GetSubsystem<UAlienmonBattleSubsystem>() : nullptr;
		APawn* P = World ? UGameplayStatics::GetPlayerPawn(World, 0) : nullptr;
		if (!B || !P) return;
		AAlienmonWildCreature* Best = nullptr; float BestD = 1e12f;
		for (TActorIterator<AAlienmonWildCreature> It(World); It; ++It)
		{
			if (It->ZoneIndex < 0 || !It->Species || (Args.Num() && It->Species->SpeciesId.ToString() != Args[0])) continue;
			const float D = FVector::DistSquared(It->GetActorLocation(), P->GetActorLocation());
			if (D < BestD) { BestD = D; Best = *It; }
		}
		if (Best) B->StartWild(Best);
	}));

bool UAlienmonBattleSubsystem::bAutoPlay = false;
bool UAlienmonBattleSubsystem::bAutoCapture = true;

static FAutoConsoleCommandWithWorldAndArgs GBattleAuto(TEXT("AlienmonBattleAuto"), TEXT("AlienmonBattleAuto 1|0 [capture 1|0]: battles play themselves (testing)"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		if (UAlienmonBattleSubsystem* B = World ? World->GetSubsystem<UAlienmonBattleSubsystem>() : nullptr)
		{
			B->bAutoPlay = Args.Num() == 0 || FCString::Atoi(*Args[0]) != 0;
			if (Args.Num() > 1) B->bAutoCapture = FCString::Atoi(*Args[1]) != 0;
		}
	}));

static FAutoConsoleCommandWithWorldAndArgs GBattleBagCmd(TEXT("AlienmonBattleBag"), TEXT("AlienmonBattleBag [item id] [team slot]: at the next battle menu open the Bag, or use the item (test)"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		if (UAlienmonBattleSubsystem* B = World ? World->GetSubsystem<UAlienmonBattleSubsystem>() : nullptr)
			B->QueueBag(Args.Num() ? FName(*Args[0]) : NAME_None, Args.Num() > 1 ? FCString::Atoi(*Args[1]) : INDEX_NONE);
	}));

static FAutoConsoleCommandWithWorldAndArgs GBattleTrainer(TEXT("AlienmonBattleTrainer"), TEXT("AlienmonBattleTrainer [name part]: battle the nearest (matching) trainer"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		UAlienmonBattleSubsystem* B = World ? World->GetSubsystem<UAlienmonBattleSubsystem>() : nullptr;
		UAlienmonNPCSubsystem* NS = World ? World->GetSubsystem<UAlienmonNPCSubsystem>() : nullptr;
		const APawn* P = World ? UGameplayStatics::GetPlayerPawn(World, 0) : nullptr;
		if (!B || !NS || !P) return;
		AAlienmonNPC* Best = nullptr; float BestD = 1e18f;
		for (AAlienmonNPC* N : NS->GetNPCs())
		{
			if (!N || N->Role != TEXT("trainer") || (Args.Num() && !N->DisplayName.Contains(Args[0]))) continue;
			const float D = FVector::DistSquared(N->GetActorLocation(), P->GetActorLocation());
			if (D < BestD) { BestD = D; Best = N; }
		}
		if (!Best) return;
		// walk up to them first (the battle stages itself between the two)
		if (ACharacter* C = Cast<ACharacter>(UGameplayStatics::GetPlayerPawn(World, 0)))
		{
			const FVector At = Best->GetActorLocation() + Best->GetActorForwardVector() * 450.f;
			C->SetActorLocation(At + FVector(0, 0, 60.f), false, nullptr, ETeleportType::TeleportPhysics);
		}
		B->StartTrainer(Best);
	}));

void UAlienmonBattleSubsystem::UpdateCamera(float Dt)
{
	if (!Cam) return;
	UWorld* World = GetWorld();
	APlayerController* PC = World->GetFirstPlayerController();
	if (!PC) return;
	float MX = 0.f, MY = 0.f;
	PC->GetInputMouseDelta(MX, MY);
	const float SX = PC->GetInputAnalogKeyState(EKeys::Gamepad_RightX), SY = PC->GetInputAnalogKeyState(EKeys::Gamepad_RightY);
	CamYaw += MX * 0.25f + SX * 110.f * Dt;
	CamPitch = FMath::Clamp(CamPitch - MY * 0.2f + SY * 70.f * Dt, -CamPitch0 - 8.f, 70.f - CamPitch0);
	if (PC->WasInputKeyJustPressed(EKeys::MouseScrollUp)) CamZoom *= 0.88f;
	if (PC->WasInputKeyJustPressed(EKeys::MouseScrollDown)) CamZoom *= 1.12f;
	const float LT = PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis), RT = PC->GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis);
	CamZoom *= FMath::Pow(1.6f, (LT - RT) * Dt);
	CamZoom = FMath::Clamp(CamZoom, 0.4f, 2.2f);
	if (PC->WasInputKeyJustPressed(EKeys::R) || PC->WasInputKeyJustPressed(EKeys::Gamepad_RightThumbstick)) { CamYaw = 0.f; CamPitch = 0.f; CamZoom = 1.f; }
	const float Yaw = FMath::DegreesToRadians(CamYaw0 + CamYaw), Pit = FMath::DegreesToRadians(CamPitch0 + CamPitch);
	// each attack: ease in on the two creatures, then back out to the whole scene
	CloseLeft = FMath::Max(0.f, CloseLeft - Dt);
	Close = FMath::FInterpTo(Close, CloseLeft > 0.f ? 1.f : 0.f, Dt, CloseLeft > 0.f ? 5.f : 2.5f);
	const FVector LookNow = FMath::Lerp(CamLook, CloseLook, Close);
	FVector Want = LookNow + FVector(FMath::Cos(Pit) * FMath::Cos(Yaw), FMath::Cos(Pit) * FMath::Sin(Yaw), FMath::Sin(Pit)) * CamDist0 * CamZoom * FMath::Lerp(1.f, CloseShare, Close);
	// out of cliffs and walls, never under the ground
	FHitResult H;
	FCollisionQueryParams Q(SCENE_QUERY_STAT(BattleCamOrbit), false);
	Q.AddIgnoredActor(PC->GetPawn());
	if (Partner) Q.AddIgnoredActor(Partner);
	if (Wild) Q.AddIgnoredActor(Wild);
	if (AAlienmonNPC* TN = TrainerNPC.Get()) Q.AddIgnoredActor(TN);  // the trainer stands at the edge of the shot, not in the way
	for (const TWeakObjectPtr<AActor>& A : CamIgnore) if (A.IsValid()) Q.AddIgnoredActor(A.Get());
	const FVector From = LookNow + FVector(0, 0, 40.f);
	if (World->SweepSingleByChannel(H, From, Want, FQuat::Identity, ECC_Camera, FCollisionShape::MakeSphere(18.f), Q) && !H.bStartPenetrating)
		Want = H.Location + (From - Want).GetSafeNormal() * 8.f;
	Want.Z = FMath::Max(Want.Z, Ground(World, Want).Z + 60.f);
	CamPos = FMath::VInterpTo(CamPos, Want, Dt, 9.f);
	// hits: a quick zoom punch toward the action and a decaying shake
	ZoomPunch = FMath::FInterpTo(ZoomPunch, 0.f, Dt, 7.f);
	Shake = FMath::FInterpTo(Shake, 0.f, Dt, 7.f);
	ShakeT += Dt;
	const FVector Punched = FMath::Lerp(CamPos, LookNow, ZoomPunch);
	const FVector Jolt = FVector(FMath::Sin(ShakeT * 53.f), FMath::Sin(ShakeT * 47.f + 1.3f), FMath::Sin(ShakeT * 61.f + 2.1f)) * Shake;
	Cam->SetActorLocationAndRotation(Punched + Jolt, (LookNow - Punched).Rotation());
}


// ------------------------------------------------------------------ dynamics (2026-12-16)

AAlienmonPlayerCharacter* UAlienmonBattleSubsystem::RookChar() const
{
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	return PC ? Cast<AAlienmonPlayerCharacter>(PC->GetPawn()) : nullptr;
}

void UAlienmonBattleSubsystem::Nudge(AActor* A, const FVector& Off, float Out, float Hold, float Back, float Delay, bool bEaseIn)
{
	if (!A || Off.IsNearlyZero()) return;
	if (!NudgeHome.Contains(A)) NudgeHome.Add(A, A->GetActorLocation());
	FNudge N; N.A = A; N.Off = Off; N.Out = FMath::Max(Out, 0.01f); N.Hold = Hold; N.Back = FMath::Max(Back, 0.01f);
	N.Delay = FMath::Max(Delay, 0.f); N.bEaseIn = bEaseIn;
	Nudges.Add(N);
}

void UAlienmonBattleSubsystem::UpdateNudges(float Dt)
{
	if (NudgeHome.Num() == 0) return;
	TMap<TWeakObjectPtr<AActor>, FVector> Sum;
	for (int32 i = Nudges.Num() - 1; i >= 0; --i)
	{
		FNudge& N = Nudges[i];
		AActor* A = N.A.Get();
		if (!A) { Nudges.RemoveAt(i); continue; }
		N.T += Dt * A->CustomTimeDilation;
		const float T = N.T - N.Delay;   // still waiting out the delay: no offset yet
		float K;
		if (T <= 0.f) K = 0.f;
		else if (T < N.Out) { const float x = T / N.Out; K = N.bEaseIn ? x * x : 1.f - (1.f - x) * (1.f - x); }   // strike: ease in; recoil: ease out
		else if (T < N.Out + N.Hold) K = 1.f;
		else { const float x = FMath::Clamp((T - N.Out - N.Hold) / N.Back, 0.f, 1.f); K = 1.f - x * x * (3.f - 2.f * x); }
		Sum.FindOrAdd(N.A) += N.Off * K;
		if (T >= N.Out + N.Hold + N.Back) Nudges.RemoveAt(i);
	}
	for (auto It = NudgeHome.CreateIterator(); It; ++It)
	{
		AActor* A = It.Key().Get();
		if (!A) { It.RemoveCurrent(); continue; }
		const FVector* Off = Sum.Find(It.Key());
		A->SetActorLocation(It.Value() + (Off ? *Off : FVector::ZeroVector));
		if (!Off) It.RemoveCurrent();
	}
}

void UAlienmonBattleSubsystem::SettleNudges()
{
	for (auto& KV : NudgeHome) if (AActor* A = KV.Key.Get()) A->SetActorLocation(KV.Value);
	NudgeHome.Reset();
	Nudges.Reset();
}

void UAlienmonBattleSubsystem::HitStop(float Seconds)
{
	HitStopLeft = FMath::Max(HitStopLeft, Seconds);
	for (AActor* A : { (AActor*)Partner, (AActor*)Wild }) if (A) A->CustomTimeDilation = 0.04f;
}

void UAlienmonBattleSubsystem::PopText(const AActor* Over, const FString& Text, const FColor& Color, float Size)
{
	const AAlienmonWildCreature* C = Cast<AAlienmonWildCreature>(Over);
	if (!Over) return;
	const FVector At = Over->GetActorLocation() + FVector(0, 0, (C ? C->HeightCm() : 100.f) + 14.f);
	if (Widget) Widget->AddPop(Text, FLinearColor(Color), At, Size);
}

void UAlienmonBattleSubsystem::UpdatePopups(float Dt)
{
	if (Widget) Widget->TickPops(Dt);
}
