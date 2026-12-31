#include "Battle/AlienmonBattleMath.h"

int32 FAlienmonBattleMath::Stat(int32 Base, int32 Potential, int32 Level, bool bHP)
{
	const int32 Core = FMath::FloorToInt(float((2 * Base + Potential) * Level) / 100.f);
	return bHP ? Core + Level + 10 : Core + 5;
}

float FAlienmonBattleMath::StageMultiplier(int32 Stage)
{
	Stage = FMath::Clamp(Stage, -6, 6);
	return Stage >= 0 ? (2.f + Stage) / 2.f : 2.f / (2.f - Stage);
}

float FAlienmonBattleMath::Effectiveness(FName MoveType, const TArray<FName>& DefenderTypes, const TArray<TPair<FName, FName>>& StrongPairs)
{
	if (MoveType.IsNone() || MoveType == TEXT("None")) return 1.f;
	float M = 1.f;
	for (const FName& D : DefenderTypes)
	{
		if (D.IsNone()) continue;
		if (StrongPairs.Contains(TPair<FName, FName>(MoveType, D))) M *= 2.f;
		else if (StrongPairs.Contains(TPair<FName, FName>(D, MoveType)) || D == MoveType) M *= 0.5f;
	}
	return M;
}

int32 FAlienmonBattleMath::Damage(int32 Level, int32 Power, float Attack, float Defense, float Stab, float TypeMul, float Crit, float Roll)
{
	const float Base = ((2.f * Level) / 5.f + 2.f) * Power * Attack / FMath::Max(Defense, 1.f) / 50.f + 2.f;
	return FMath::Max(1, FMath::FloorToInt(Base * Stab * TypeMul * Crit * Roll));
}

int32 FAlienmonBattleMath::XPForLevel(int32 Level)
{
	return FMath::RoundToInt(float(Level) * Level * Level * 0.8f);
}

int32 FAlienmonBattleMath::XPYield(int32 FoeLevel)
{
	return FMath::FloorToInt(60.f * FoeLevel / 5.f) + 8;
}

int32 FAlienmonBattleMath::MaxPP(int32 Power)
{
	return Power <= 0 ? 20 : Power <= 40 ? 35 : Power <= 60 ? 25 : Power <= 80 ? 20 : Power <= 100 ? 15 : 10;
}

float FAlienmonBattleMath::RarityFactor(FName Rarity, int32 Stage)
{
	const float R = Rarity == TEXT("signature") ? 0.75f : Rarity == TEXT("legendary") ? 0.55f : 1.f;
	return R * (Stage >= 3 ? 0.7f : Stage == 2 ? 0.85f : 1.f);
}

float FAlienmonBattleMath::SyncZoneWidth(float HPFraction, bool bHasStatus, float PodMultiplier, float Rarity)
{
	const float W = 12.f * (1.f + 1.6f * (1.f - FMath::Clamp(HPFraction, 0.f, 1.f))) * (bHasStatus ? 1.35f : 1.f) * PodMultiplier * Rarity;
	return FMath::Clamp(W, 6.f, 110.f);
}

float FAlienmonBattleMath::SyncCatchChance(float Distance, float ZoneWidth, bool bSignature)
{
	if (Distance <= 2.f) return 1.f;
	if (Distance <= ZoneWidth * 0.5f) return bSignature ? 0.55f : 0.8f;
	return 0.08f;
}

bool FAlienmonBattleMath::RunSucceeds(float Speed, float FoeSpeed, int32 Attempts, int32 Roll)
{
	if (Speed >= FoeSpeed) return true;
	const int32 V = (FMath::FloorToInt(Speed * 128.f / FMath::Max(FoeSpeed, 1.f)) + 30 * Attempts) % 256;
	return V > Roll;
}
