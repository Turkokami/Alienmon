#include "Battle/AlienmonGameData.h"

#include "Battle/AlienmonBattleMath.h"
#include "Core/AlienmonSaveGame.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Creatures/AlienmonSpeciesData.h"
#include "Containers/Ticker.h"
#include "Engine/DataTable.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "HAL/IConsoleManager.h"
#include "Kismet/GameplayStatics.h"

DEFINE_LOG_CATEGORY_STATIC(LogAlienmonData, Log, All);

namespace
{
	const TCHAR* GStatKeys[] = { TEXT("hp"), TEXT("atk"), TEXT("def"), TEXT("spa"), TEXT("spd"), TEXT("spe") };

	int32 BaseOf(const UAlienmonSpeciesData* D, int32 I)
	{
		if (!D) return 45;
		const FAlienmonBaseStats& S = D->BaseStats;
		switch (I) { case 0: return S.Vitality; case 1: return S.Attack; case 2: return S.Defense; case 3: return S.Focus; case 4: return S.Resolve; default: return S.Speed; }
	}
}

void UAlienmonGameData::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	Rng.Initialize(FPlatformTime::Cycles());
	Moves = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_Moves.DT_Moves"));
	TypeChart = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_TypeChart.DT_TypeChart"));
	Learnsets = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_Learnsets.DT_Learnsets"));
	PodTable = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_Pods.DT_Pods"));
	ItemTable = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_Items.DT_Items"));
	DexTable = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_Dex.DT_Dex"), nullptr, LOAD_NoWarn | LOAD_Quiet);
	if (const UDataTable* Evo = LoadObject<UDataTable>(nullptr, TEXT("/Game/Alienmon/Data/DT_Evolutions.DT_Evolutions"), nullptr, LOAD_NoWarn | LOAD_Quiet))
		Evo->ForeachRow<FAlienmonEvolveRow>(TEXT("evo"), [this](const FName&, const FAlienmonEvolveRow& R) { Evolutions.Add(R.From, TPair<FName, int32>(R.To, R.Level)); if (R.Shards > 0) EvolveShards.Add(R.From, R.Shards); });
	if (TypeChart)
	{
		TypeChart->ForeachRow<FAlienmonTypeRow>(TEXT("types"), [this](const FName&, const FAlienmonTypeRow& R) { Strong.Add(TPair<FName, FName>(R.Attacker, R.Defender)); });
	}
	if (Learnsets)
	{
		Learnsets->ForeachRow<FAlienmonLearnRow>(TEXT("learn"), [this](const FName&, const FAlienmonLearnRow& R) { LearnBySpecies.FindOrAdd(R.Species).Add(TPair<int32, FName>(R.Level, R.Move)); });
		for (TPair<FName, TArray<TPair<int32, FName>>>& KV : LearnBySpecies) KV.Value.StableSort([](const TPair<int32, FName>& A, const TPair<int32, FName>& B) { return A.Key < B.Key; });
	}
	// the engine's red on-screen warnings (ray tracing / shadow budgets) are for developers, not testers; -AlienmonScreenMessages shows them
	if (!GIsEditor && !FParse::Param(FCommandLine::Get(), TEXT("AlienmonScreenMessages"))) GAreScreenMessagesEnabled = false;
	SessionStart = FPlatformTime::Seconds();
	bSaveEnabled = !FParse::Param(FCommandLine::Get(), TEXT("AlienmonNoSave"));
	bStoryEnabled = !FParse::Param(FCommandLine::Get(), TEXT("AlienmonNoStory"));
	bInvincible = FParse::Param(FCommandLine::Get(), TEXT("AlienmonInvincible"));
	if (bSaveEnabled) LoadFromSlot();
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] game data: moves=%d types=%d learnsets=%d pods=%d items=%d"), Moves ? Moves->GetRowMap().Num() : 0, Strong.Num(), LearnBySpecies.Num(), PodTable ? PodTable->GetRowMap().Num() : 0, ItemTable ? ItemTable->GetRowMap().Num() : 0);
}

UAlienmonGameData* UAlienmonGameData::Get(const UObject* WorldContext)
{
	const UGameInstance* GI = UGameplayStatics::GetGameInstance(WorldContext);
	return GI ? GI->GetSubsystem<UAlienmonGameData>() : nullptr;
}

UAlienmonSpeciesData* UAlienmonGameData::FindSpecies(FName Species)
{
	if (TObjectPtr<UAlienmonSpeciesData>* Hit = SpeciesCache.Find(Species)) return *Hit;
	const FString S = Species.ToString();
	UAlienmonSpeciesData* D = LoadObject<UAlienmonSpeciesData>(nullptr, *FString::Printf(TEXT("/Game/Alienmon/Creatures/%s/DA_Species_%s.DA_Species_%s"), *S, *S, *S), nullptr, LOAD_NoWarn | LOAD_Quiet);
	SpeciesCache.Add(Species, D);
	return D;
}

const FAlienmonMoveRow* UAlienmonGameData::FindMove(FName Move) const
{
	return Moves ? Moves->FindRow<FAlienmonMoveRow>(Move, TEXT("move"), false) : nullptr;
}

const FAlienmonPodRow* UAlienmonGameData::FindPod(FName Pod) const
{
	return PodTable ? PodTable->FindRow<FAlienmonPodRow>(Pod, TEXT("pod"), false) : nullptr;
}

TArray<FName> UAlienmonGameData::TypesOf(FName Species)
{
	TArray<FName> T;
	if (const UAlienmonSpeciesData* D = FindSpecies(Species))
	{
		// tags are Alienmon.Type.<Name>
		for (const FGameplayTag& G : { D->PrimaryType, D->SecondaryType })
		{
			if (!G.IsValid()) continue;
			FString S = G.ToString(); int32 Dot;
			if (S.FindLastChar(TEXT('.'), Dot)) S = S.Mid(Dot + 1);
			T.Add(FName(*S));
		}
	}
	return T;
}

float UAlienmonGameData::Effectiveness(FName MoveType, FName DefenderSpecies)
{
	return FAlienmonBattleMath::Effectiveness(MoveType, TypesOf(DefenderSpecies), Strong);
}

FAlienmonMon UAlienmonGameData::MakeMon(FName Species, int32 Level, FRandomStream& R)
{
	FAlienmonMon M;
	M.Species = Species;
	M.Level = FMath::Clamp(Level, 1, 100);
	M.XP = FAlienmonBattleMath::XPForLevel(M.Level);
	for (int32 i = 0; i < 6; ++i) M.Potential.Add(R.RandRange(0, 31));
	if (const TArray<TPair<int32, FName>>* L = LearnBySpecies.Find(Species))
	{
		for (const TPair<int32, FName>& E : *L) if (E.Key <= M.Level) Learn(M, E.Value);
	}
	if (M.Moves.Num() == 0) Learn(M, TEXT("Ram"));
	M.HP = MaxHP(M);
	return M;
}

int32 UAlienmonGameData::MaxHP(const FAlienmonMon& M)
{
	return FAlienmonBattleMath::Stat(BaseOf(FindSpecies(M.Species), 0), M.Potential.IsValidIndex(0) ? M.Potential[0] : 15, M.Level, true);
}

int32 UAlienmonGameData::StatOf(const FAlienmonMon& M, int32 I)
{
	return FAlienmonBattleMath::Stat(BaseOf(FindSpecies(M.Species), I), M.Potential.IsValidIndex(I) ? M.Potential[I] : 15, M.Level, I == 0);
}

float UAlienmonGameData::BattleStat(const FAlienmonMon& M, FName Key)
{
	int32 I = 5;
	for (int32 k = 1; k < 6; ++k) if (Key == GStatKeys[k]) I = k;
	float V = StatOf(M, I) * FAlienmonBattleMath::StageMultiplier(M.Stage(Key));
	if (Key == TEXT("atk") && M.Status == TEXT("burn")) V *= 0.5f;
	if (Key == TEXT("spe") && M.Status == TEXT("shock")) V *= 0.5f;
	return V;
}

FName UAlienmonGameData::Learn(FAlienmonMon& M, FName Move)
{
	if (M.Moves.Contains(Move) || !FindMove(Move)) return NAME_None;
	const FAlienmonMoveRow* MR = FindMove(Move);
	M.Moves.Add(Move);
	M.PP.Add(MR->PP);
	if (M.Moves.Num() <= 4) return NAME_None;
	// forget the weakest (status moves count as 55)
	int32 W = 0; auto Val = [this](FName N) { const FAlienmonMoveRow* R = FindMove(N); return R && R->Power ? R->Power : 55; };
	for (int32 i = 1; i < M.Moves.Num(); ++i) if (Val(M.Moves[i]) < Val(M.Moves[W])) W = i;
	const FName Gone = M.Moves[W];
	M.Moves.RemoveAt(W); M.PP.RemoveAt(W);
	return Gone;
}

void UAlienmonGameData::GainXP(FAlienmonMon& M, int32 Amount, TArray<FString>& Out)
{
	M.XP += Amount;
	while (M.Level < 100 && M.XP >= FAlienmonBattleMath::XPForLevel(M.Level + 1))
	{
		const int32 Old = MaxHP(M);
		M.Level++;
		M.HP += MaxHP(M) - Old;
		Out.Add(FString::Printf(TEXT("%s grew to level %d!"), *M.Species.ToString(), M.Level));
		if (const TArray<TPair<int32, FName>>* L = LearnBySpecies.Find(M.Species))
		{
			for (const TPair<int32, FName>& E : *L)
			{
				if (E.Key != M.Level || M.Moves.Contains(E.Value)) continue;
				const FName Gone = Learn(M, E.Value);
				const FAlienmonMoveRow* MR = FindMove(E.Value);
				if (!Gone.IsNone() && Gone != E.Value) if (const FAlienmonMoveRow* G = FindMove(Gone)) Out.Add(FString::Printf(TEXT("%s forgot %s."), *M.Species.ToString(), *G->Name));
				if (MR && M.Moves.Contains(E.Value)) Out.Add(FString::Printf(TEXT("%s learned %s!"), *M.Species.ToString(), *MR->Name));
			}
		}
	}
	// evolution
	const TPair<FName, int32>* Evo = Evolutions.Find(M.Species);
	if (Evo && M.GuestOf.IsEmpty() && M.Level >= Evo->Value && FindSpecies(Evo->Key) && CountOf(TEXT("signalshard")) >= EvolveShards.FindRef(M.Species)) EvolveInto(M, Evo->Key, Out);
}

void UAlienmonGameData::EvolveInto(FAlienmonMon& M, FName To, TArray<FString>& Out)
{
	if (!FindSpecies(To) || M.Species == To) return;
	const FName From = M.Species;
	const float Share = float(M.HP) / FMath::Max(1, MaxHP(M));
	Out.Add(FString::Printf(TEXT("What? %s is evolving!"), *From.ToString()));
	M.Species = To;
	M.HP = M.HP > 0 ? FMath::Max(1, FMath::RoundToInt(MaxHP(M) * Share)) : 0;
	if (const TArray<TPair<int32, FName>>* L = LearnBySpecies.Find(M.Species))
		for (const TPair<int32, FName>& E : *L) if (E.Key <= M.Level && !M.Moves.Contains(E.Value)) Learn(M, E.Value);
	Out.Add(FString::Printf(TEXT("%s evolved into %s!"), *From.ToString(), *M.Species.ToString()));
	MarkCaught(M.Species);
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] evolve: %s -> %s at Lv%d"), *From.ToString(), *M.Species.ToString(), M.Level);
}

int32 UAlienmonGameData::CatchCount(FName Species) const
{
	if (Species == TEXT("*")) { int32 N = 0; for (const TPair<FName, int32>& P : CatchLog) N += P.Value; return N; }
	const int32* N = CatchLog.Find(Species);
	return N ? *N : 0;
}

void UAlienmonGameData::HealAll()
{
	for (FAlienmonMon& M : Party)
	{
		M.HP = MaxHP(M); M.Status = NAME_None; M.Confused = 0; M.Stages.Reset();
		for (int32 i = 0; i < M.Moves.Num(); ++i) if (const FAlienmonMoveRow* R = FindMove(M.Moves[i])) M.PP[i] = R->PP;
	}
}

int32 UAlienmonGameData::LeadIndex() const
{
	for (int32 i = 0; i < Party.Num(); ++i) if (Party[i].HP > 0) return i;
	return INDEX_NONE;
}

void UAlienmonGameData::EnsureStarterTeam()
{
	if (Party.Num() > 0) return;
	// a new game. The book: Rook's first partner is Plazmo, the little flame from the Starfall, plus a new Linker's kit
	// (added on top, so anything bought before the first battle isn't lost)
	Party.Add(MakeMon(FindSpecies(TEXT("Plazmo")) ? FName(TEXT("Plazmo")) : FName(TEXT("Dunetrot")), 6, Rng));
	LogCatch(Party[0].Species);
	Pods.FindOrAdd(TEXT("stasis")) += 5; Pods.FindOrAdd(TEXT("harmonic")) += 1;
	Items.FindOrAdd(TEXT("gel")) += 3; Items.FindOrAdd(TEXT("revive")) += 1; Items.FindOrAdd(TEXT("cure")) += 2;  // as in the web game
}

TArray<TPair<FName, const FAlienmonDexRow*>> UAlienmonGameData::DexList() const
{
	TArray<TPair<FName, const FAlienmonDexRow*>> L;
	if (!DexTable) return L;
	for (const TPair<FName, uint8*>& KV : DexTable->GetRowMap()) L.Add(TPair<FName, const FAlienmonDexRow*>(KV.Key, reinterpret_cast<const FAlienmonDexRow*>(KV.Value)));
	L.Sort([](const TPair<FName, const FAlienmonDexRow*>& A, const TPair<FName, const FAlienmonDexRow*>& B) { return A.Value->Number < B.Value->Number; });
	return L;
}

// ---- bag + shop ----

const FAlienmonItemRow* UAlienmonGameData::FindItem(FName Item) const
{
	return ItemTable ? ItemTable->FindRow<FAlienmonItemRow>(Item, TEXT("item"), false) : nullptr;
}

TArray<FName> UAlienmonGameData::ItemIds(bool bShop) const
{
	TArray<FName> L;
	if (!ItemTable) return L;
	for (const TPair<FName, uint8*>& KV : ItemTable->GetRowMap())
	{
		const FAlienmonItemRow* R = reinterpret_cast<const FAlienmonItemRow*>(KV.Value);
		if (!bShop || R->ShopOrder > 0) L.Add(KV.Key);
	}
	if (bShop) L.Sort([this](const FName& A, const FName& B) { return FindItem(A)->ShopOrder < FindItem(B)->ShopOrder; });
	return L;
}

int32 UAlienmonGameData::CountOf(FName Item) const
{
	const FAlienmonItemRow* R = FindItem(Item);
	// key items: the web game's own (Linker kit) are always owned; earned ones (Signal Shards, one per Keeper) count what was given
	if (R && R->Effect == TEXT("key"))
	{
		if (Items.Contains(Item)) return Items.FindRef(Item);
		if (Item != TEXT("signalshard")) return 1;
		int32 N = 0;   // saves from before 2026-12-17 only kept the story's "shardgot.<world>.<beat>" flags
		for (const FName& F : Flags) if (F.ToString().StartsWith(TEXT("shardgot."))) ++N;
		return N;
	}
	if (R && R->Effect == TEXT("pod")) return Pods.FindRef(Item);
	return Items.FindRef(Item);
}

void UAlienmonGameData::Give(FName Item, int32 Count)
{
	const FAlienmonItemRow* R = FindItem(Item);
	if (R && R->Effect == TEXT("key") && Item != TEXT("signalshard")) return;   // always owned
	if (Item == TEXT("signalshard") && !Items.Contains(Item)) Items.Add(Item, FMath::Max(0, CountOf(Item) - Count));   // older saves: flags only (the story adds the flag first)
	TMap<FName, int32>& Bag = (R && R->Effect == TEXT("pod")) || FindPod(Item) ? Pods : Items;
	int32& N = Bag.FindOrAdd(Item);
	N = FMath::Clamp(N + Count, 0, 999);
}

bool UAlienmonGameData::Buy(FName Item, FString& Msg)
{
	const FAlienmonItemRow* R = FindItem(Item);
	if (!R || R->Price <= 0) { Msg = TEXT("That isn't for sale."); return false; }
	if (Stardust < R->Price) { Msg = TEXT("You don't have enough Stardust."); return false; }
	if (CountOf(Item) >= 999) { Msg = TEXT("Your bag can't hold any more of those."); return false; }
	Stardust -= R->Price;
	Give(Item, 1);
	Msg = FString::Printf(TEXT("Bought a %s! Thank you!"), *R->Name);
	return true;
}

bool UAlienmonGameData::Sell(FName Item, FString& Msg)
{
	const FAlienmonItemRow* R = FindItem(Item);
	if (!R || R->Effect == TEXT("key") || R->Price <= 0) { Msg = TEXT("I can't buy that from you."); return false; }
	if (CountOf(Item) <= 0) { Msg = TEXT("You don't have any of those."); return false; }
	Give(Item, -1);
	Stardust += R->Price / 2;
	Msg = FString::Printf(TEXT("Sold a %s for %d Stardust."), *R->Name, R->Price / 2);
	return true;
}

bool UAlienmonGameData::NeedsTarget(FName Item) const
{
	const FAlienmonItemRow* R = FindItem(Item);
	return R && (R->Effect == TEXT("heal") || R->Effect == TEXT("revive") || R->Effect == TEXT("cure") || R->Effect == TEXT("pp"));
}

bool UAlienmonGameData::UseItem(FName Item, FAlienmonMon* M, FAlienmonMon* Foe, TArray<FString>& Out)
{
	const FAlienmonItemRow* R = FindItem(Item);
	if (!R || CountOf(Item) <= 0) { Out.Add(TEXT("Rook doesn't have one.")); return false; }
	const FName E = R->Effect;
	const FString Sp = M ? M->Species.ToString() : FString();
	bool bUsed = true;
	TArray<FString> Said;
	if (E == TEXT("heal"))
	{
		if (!M) return false;
		const int32 Max = MaxHP(*M);
		if (M->HP <= 0) { Said.Add(Sp + TEXT(" has fainted. Use a Revive Spark.")); bUsed = false; }
		else if (M->HP >= Max) { Said.Add(Sp + TEXT("'s HP is already full.")); bUsed = false; }
		else { const int32 A = FMath::Min(FMath::RoundToInt(R->Amount), Max - M->HP); M->HP += A; Said.Add(FString::Printf(TEXT("%s recovered %d HP!"), *Sp, A)); }
	}
	else if (E == TEXT("healall"))
	{
		bool bAny = false;
		for (FAlienmonMon& X : Party) if (X.HP > 0 && X.HP < MaxHP(X)) { X.HP = MaxHP(X); bAny = true; }
		if (bAny) Said.Add(TEXT("The whole team was fully healed!")); else { Said.Add(TEXT("Everyone is already at full HP.")); bUsed = false; }
	}
	else if (E == TEXT("revive"))
	{
		if (!M) return false;
		if (M->HP > 0) { Said.Add(Sp + TEXT(" hasn't fainted.")); bUsed = false; }
		else { M->HP = FMath::Max(1, FMath::FloorToInt(MaxHP(*M) * R->Amount)); M->Status = NAME_None; Said.Add(Sp + TEXT(" was revived!")); }
	}
	else if (E == TEXT("cure"))
	{
		if (!M) return false;
		if (M->Status.IsNone()) { Said.Add(Sp + TEXT(" has no status to cure.")); bUsed = false; }
		else if (M->HP <= 0) { Said.Add(Sp + TEXT(" has fainted. Use a Revive Spark.")); bUsed = false; }
		else { M->Status = NAME_None; Said.Add(Sp + TEXT(" was cured!")); }
	}
	else if (E == TEXT("pp"))
	{
		if (!M) return false;
		bool bAny = false;
		for (int32 i = 0; i < M->Moves.Num(); ++i)
		{
			const FAlienmonMoveRow* Mv = FindMove(M->Moves[i]);
			if (!Mv || !M->PP.IsValidIndex(i) || M->PP[i] >= Mv->PP) continue;
			M->PP[i] = FMath::Min(Mv->PP, M->PP[i] + FMath::RoundToInt(R->Amount));
			bAny = true;
		}
		if (bAny) Said.Add(Sp + TEXT("'s moves were restored!")); else { Said.Add(Sp + TEXT("'s moves are already full.")); bUsed = false; }
	}
	else if (E == TEXT("tether"))
	{
		if (!Foe) { Out.Add(TEXT("Use it in a battle, on a wild Alienmon.")); return false; }
		const int32 Dmg = FMath::Min(FMath::Max(1, MaxHP(*Foe) / 4), Foe->HP - 1);
		if (Dmg > 0) { Foe->HP -= Dmg; Said.Add(FString::Printf(TEXT("A violet ring pulses around the wild %s. It was weakened! It has %d HP left."), *Foe->Species.ToString(), Foe->HP)); }
		else Said.Add(FString::Printf(TEXT("The wild %s can't be weakened any further."), *Foe->Species.ToString()));
	}
	else if (E == TEXT("stun"))
	{
		if (!Foe) { Out.Add(TEXT("Use it in a battle, on a wild Alienmon.")); return false; }
		if (Foe->Status.IsNone()) { Foe->Status = TEXT("shock"); Said.Add(FString::Printf(TEXT("The wild %s is shocked! It'll be easier to catch."), *Foe->Species.ToString())); }
		else Said.Add(FString::Printf(TEXT("It had no effect on %s. It already has a status problem."), *Foe->Species.ToString()));
	}
	else if (E == TEXT("jam"))
	{
		if (JamLeft > 0.f) { Out.Add(FString::Printf(TEXT("A Signal Jammer is already running (%d steps left)."), FMath::CeilToInt(JamLeft / 100.f))); return false; }
		JamLeft = R->Amount * 100.f;
		Said.Add(FString::Printf(TEXT("Rook switched on the Signal Jammer. Wild Alienmon will keep away for %d steps."), FMath::RoundToInt(R->Amount)));
	}
	else if (E == TEXT("pod")) { Out.Add(TEXT("Pods are thrown at wild Alienmon in battle (Capture).")); return false; }
	else { Out.Add(R->Description); return false; }
	if (bUsed) { Give(Item, -1); Out.Add(FString::Printf(TEXT("Rook used a %s."), *R->Name)); }
	Out.Append(Said);
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] item %s %s: %s"), *Item.ToString(), bUsed ? TEXT("used") : TEXT("no effect"), *FString::Join(Said, TEXT(" ")));
	return bUsed;
}

// ---- saving ----

void UAlienmonGameData::FillSave(UAlienmonSaveGame* S, UWorld* World)
{
	S->Version = UAlienmonSaveGame::CurrentVersion;
	S->SavedAt = FDateTime::Now();
	const double Now = FPlatformTime::Seconds();
	PlaySeconds += Now - SessionStart; SessionStart = Now;
	S->PlaySeconds = PlaySeconds;
	S->Party = Party;
	S->Party.RemoveAll([](const FAlienmonMon& M) { return !M.GuestOf.IsEmpty(); });  // a friend's partner (story battles) isn't Rook's
	S->Box = Box;
	S->Pods = Pods;
	S->Items = Items;
	S->Flags = Flags;
	S->Seen = Seen;
	S->StoryStep = StoryStep;
	S->RespawnMap = RespawnMap; S->RespawnAt = RespawnAt;
	S->Caught = Caught;
	S->CatchLog = CatchLog;
	S->JamLeft = JamLeft;
	S->Stardust = Stardust;
	for (FAlienmonMon& M : S->Party) { M.Confused = 0; M.Stages.Reset(); }
	S->bHasRookSpot = false;
	if (World)
	{
		S->Map = UGameplayStatics::GetCurrentLevelName(World, true);
		const APlayerController* PC = World->GetFirstPlayerController();
		if (const APawn* P = PC ? PC->GetPawn() : nullptr)
		{
			// his feet on the ground below him (not mid-jump)
			FHitResult H;
			const FVector L = P->GetActorLocation();
			if (World->LineTraceSingleByObjectType(H, L, L - FVector(0, 0, 3000.f), FCollisionObjectQueryParams(ECC_WorldStatic)))
			{
				S->bHasRookSpot = true;
				S->RookLocation = H.ImpactPoint;
				S->RookYaw = P->GetActorRotation().Yaw;
			}
		}
		if (!S->bHasRookSpot && FeetMap == S->Map && !FeetMap.IsEmpty()) { S->bHasRookSpot = true; S->RookLocation = FeetAt; S->RookYaw = FeetYaw; }
	}
}

void UAlienmonGameData::ApplySave(const UAlienmonSaveGame* S)
{
	Party = S->Party;
	Box = S->Box;
	Pods = S->Pods;
	Items = S->Items;
	Flags = S->Flags;
	Seen = S->Seen;
	StoryStep = S->StoryStep.IsNone() ? FName(TEXT("intro")) : S->StoryStep;
	RespawnMap = S->RespawnMap; RespawnAt = S->RespawnAt;
	Caught = S->Caught;
	CatchLog = S->CatchLog;
	JamLeft = S->JamLeft;
	Stardust = S->Stardust;
	PlaySeconds = S->PlaySeconds;
	SessionStart = FPlatformTime::Seconds();
	for (TArray<FAlienmonMon>* L : { &Party, &Box })
	{
		for (FAlienmonMon& M : *L)
		{
			for (int32 i = 0; i < M.Moves.Num(); ++i)
			{
				const FAlienmonMoveRow* R = FindMove(M.Moves[i]);
				if (M.PP[i] < 0 || (R && M.PP[i] > R->PP)) M.PP[i] = R ? R->PP : 0;
			}
			M.HP = FMath::Min(M.HP, MaxHP(M));
		}
	}
	bStartPending = S->bHasRookSpot && !S->Map.IsEmpty();
	StartMap = S->Map; StartLocation = S->RookLocation; StartYaw = S->RookYaw;
}

bool UAlienmonGameData::SaveToSlot(UWorld* World)
{
	if (!bSaveEnabled || bVisiting || Party.Num() == 0) return false;
	UAlienmonSaveGame* S = NewObject<UAlienmonSaveGame>();
	FillSave(S, World);
	const bool bOk = UGameplayStatics::SaveGameToSlot(S, UAlienmonSaveGame::SlotName, 0);
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] save %s: team %d box %d map %s spot %s"), bOk ? TEXT("written") : TEXT("FAILED"), Party.Num(), Box.Num(), *S->Map,
		S->bHasRookSpot ? *S->RookLocation.ToCompactString() : TEXT("none"));
	return bOk;
}

bool UAlienmonGameData::LoadFromSlot()
{
	if (!UGameplayStatics::DoesSaveGameExist(UAlienmonSaveGame::SlotName, 0)) return false;
	UAlienmonSaveGame* S = Cast<UAlienmonSaveGame>(UGameplayStatics::LoadGameFromSlot(UAlienmonSaveGame::SlotName, 0));
	if (!S) { UE_LOG(LogAlienmonData, Warning, TEXT("[Claude] save unreadable - starting fresh (file kept)")); bSaveEnabled = false; return false; }
	const int32 Was = S->Version;
	if (!S->Migrate()) { UE_LOG(LogAlienmonData, Warning, TEXT("[Claude] save is from a newer version (%d) - not touching it"), Was); bSaveEnabled = false; return false; }
	ApplySave(S);
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] save loaded (v%d%s): team %d box %d, %.0f min played"), S->Version, Was != S->Version ? *FString::Printf(TEXT(", upgraded from v%d"), Was) : TEXT(""),
		Party.Num(), Box.Num(), PlaySeconds / 60.0);
	return true;
}

void UAlienmonGameData::VisitWorld(UWorld* World, const FString& Map)
{
	if (!bVisiting)
	{
		SaveToSlot(World);
		VisitHome = NewObject<UAlienmonSaveGame>(this);
		FillSave(VisitHome, World);
		// straight from the title screen the ground may not have streamed in yet: the spot the save put him at
		if (!VisitHome->bHasRookSpot && StartMap == VisitHome->Map && !StartMap.IsEmpty())
		{
			VisitHome->bHasRookSpot = true; VisitHome->RookLocation = StartLocation; VisitHome->RookYaw = StartYaw;
		}
		bStoryBeforeVisit = bStoryEnabled;
	}
	bVisiting = true; bStoryEnabled = false; bFlyOnArrival = true; bStartPending = false;
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] visit: %s (home %s, step %s)"), *Map, *VisitHome->Map, *StoryStep.ToString());
	UGameplayStatics::OpenLevel(World, FName(*(TEXT("/Game/Alienmon/Maps/") + Map)));
}

void UAlienmonGameData::EndVisit(UWorld* World)
{
	if (!bVisiting || !VisitHome) return;
	const FString Map = VisitHome->Map;
	ApplySave(VisitHome);
	VisitHome = nullptr;
	bVisiting = false; bFlyOnArrival = false; bStoryEnabled = bStoryBeforeVisit;
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] visit over: home to %s, step %s, team %d"), *Map, *StoryStep.ToString(), Party.Num());
	UGameplayStatics::OpenLevel(World, FName(*(TEXT("/Game/Alienmon/Maps/") + Map)));
}

void UAlienmonGameData::NewGame()
{
	UGameplayStatics::DeleteGameInSlot(UAlienmonSaveGame::SlotName, 0);
	Party.Reset(); Box.Reset(); Pods.Reset(); Items.Reset(); Flags.Reset(); Seen.Reset(); Caught.Reset(); CatchLog.Reset(); StoryStep = TEXT("intro"); RespawnMap = NAME_None; RespawnAt = FVector::ZeroVector; JamLeft = 0.f; Stardust = 200;
	PlaySeconds = 0.0; SessionStart = FPlatformTime::Seconds(); bStartPending = false;
	UE_LOG(LogAlienmonData, Log, TEXT("[Claude] new game: save deleted"));
}

bool UAlienmonGameData::TakeRookStart(const FString& Map, FVector& Location, float& Yaw)
{
	if (!bStartPending || Map != StartMap) return false;
	bStartPending = false;
	Location = StartLocation; Yaw = StartYaw;
	return true;
}

// ---- console ----
static FAutoConsoleCommandWithWorldAndArgs GPartyCmd(TEXT("AlienmonParty"), TEXT("Log Rook's team"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>&, UWorld* World)
	{
		UAlienmonGameData* G = UAlienmonGameData::Get(World);
		if (!G) return;
		for (const FAlienmonMon& M : G->Party)
		{
			FString Mv; for (const FName& N : M.Moves) Mv += N.ToString() + TEXT(" ");
			UE_LOG(LogAlienmonData, Log, TEXT("[Claude] party %s Lv%d HP %d/%d XP %d moves %s"), *M.Species.ToString(), M.Level, M.HP, G->MaxHP(M), M.XP, *Mv);
		}
		for (const FAlienmonMon& M : G->Box) UE_LOG(LogAlienmonData, Log, TEXT("[Claude] box %s Lv%d"), *M.Species.ToString(), M.Level);
		UE_LOG(LogAlienmonData, Log, TEXT("[Claude] pods stasis %d harmonic %d singularity %d"), G->Pods.FindRef(TEXT("stasis")), G->Pods.FindRef(TEXT("harmonic")), G->Pods.FindRef(TEXT("singularity")));
	}));

static FAutoConsoleCommandWithWorldAndArgs GSaveCmd(TEXT("AlienmonSave"), TEXT("Write the save now"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>&, UWorld* World) { if (UAlienmonGameData* G = UAlienmonGameData::Get(World)) G->SaveToSlot(World); }));

static FAutoConsoleCommandWithWorldAndArgs GNewGameCmd(TEXT("AlienmonNewGame"), TEXT("Delete the save and the team (the starter comes back at the next battle)"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>&, UWorld* World) { if (UAlienmonGameData* G = UAlienmonGameData::Get(World)) G->NewGame(); }));

static FAutoConsoleCommandWithWorldAndArgs GGiveCmd(TEXT("AlienmonGive"), TEXT("AlienmonGive <Species> <Level>: add an Alienmon to Rook's team"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		UAlienmonGameData* G = UAlienmonGameData::Get(World);
		if (!G || Args.Num() == 0 || !G->FindSpecies(FName(*Args[0]))) return;
		G->EnsureStarterTeam();
		FRandomStream R(FPlatformTime::Cycles());
		const FAlienmonMon M = G->MakeMon(FName(*Args[0]), Args.Num() > 1 ? FCString::Atoi(*Args[1]) : 5, R);
		if (G->Party.Num() < UAlienmonGameData::MaxParty) G->Party.Insert(M, 0); else G->Box.Add(M);
		G->LogCatch(M.Species);
		UE_LOG(LogAlienmonData, Log, TEXT("[Claude] gave %s"), *Args[0]);
	}));

// Tests: run a console command later (ExecCmds all run at start): AlienmonLater 3 AlienmonUseDoor
static FAutoConsoleCommandWithWorldAndArgs GLaterCmd(TEXT("AlienmonLater"), TEXT("AlienmonLater <seconds> <command ...>: run a console command after a delay"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		if (Args.Num() < 2 || !World) return;
		const float Delay = FCString::Atof(*Args[0]);
		const FString Cmd = FString::Join(TArrayView<const FString>(Args).RightChop(1), TEXT(" "));
		TWeakObjectPtr<UWorld> W(World);
		FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateLambda([W, Cmd](float) -> bool
		{
			UWorld* Wd = W.Get();
			if (!Wd && GEngine)  // the level was reloaded / changed meanwhile: the game world now
				for (const FWorldContext& C : GEngine->GetWorldContexts())
					if (C.World() && (C.WorldType == EWorldType::Game || C.WorldType == EWorldType::PIE)) { Wd = C.World(); break; }
			if (Wd)
			{
				UE_LOG(LogAlienmonData, Log, TEXT("[Claude] later: %s"), *Cmd);
				// through the player controller, so Exec functions on Rook (AlienmonAutoWalk) are found too
				if (APlayerController* PC = Wd->GetFirstPlayerController()) PC->ConsoleCommand(Cmd, true);
				else GEngine->Exec(Wd, *Cmd);
			}
			return false;
		}), Delay);
	}));

// Tests: AlienmonLead <team slot> [1 = one XP short of its next level] - put that Alienmon in front
static FAutoConsoleCommandWithWorldAndArgs GLeadCmd(TEXT("AlienmonLead"), TEXT("AlienmonLead <team slot> [1]: move a team member to the front (1: one XP short of the next level)"),
	FConsoleCommandWithWorldAndArgsDelegate::CreateLambda([](const TArray<FString>& Args, UWorld* World)
	{
		UAlienmonGameData* G = UAlienmonGameData::Get(World);
		if (!G || !Args.Num()) return;
		const int32 Slot = FCString::Atoi(*Args[0]);
		if (!G->Party.IsValidIndex(Slot)) return;
		FAlienmonMon M = G->Party[Slot];
		if (Args.Num() > 1 && FCString::Atoi(*Args[1]) != 0) M.XP = FAlienmonBattleMath::XPForLevel(M.Level + 1) - 1;
		G->Party.RemoveAt(Slot);
		G->Party.Insert(M, 0);
		UE_LOG(LogAlienmonData, Log, TEXT("[Claude] lead: %s Lv%d XP %d"), *M.Species.ToString(), M.Level, M.XP);
	}));
