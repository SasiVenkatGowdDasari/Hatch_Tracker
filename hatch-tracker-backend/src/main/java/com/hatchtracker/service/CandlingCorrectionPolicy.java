package com.hatchtracker.service;

import com.hatchtracker.enums.BatchStatus;
import com.hatchtracker.util.HatchRateCalculator;

/** Pure validation and slot accounting for a historical count correction. */
final class CandlingCorrectionPolicy {
    private CandlingCorrectionPolicy(){}
    static int occupied(BatchStatus status,boolean cleared,int total,int oldCount,int corrected,Integer hatched,int oldOccupied){
        if(status!=BatchStatus.CANDLED&&status!=BatchStatus.HATCHED&&status!=BatchStatus.DELIVERED)
            throw new IllegalArgumentException("Candling has not been recorded.");
        HatchRateCalculator.validateCandlingCounts(total,corrected);
        if(oldCount==corrected) throw new IllegalArgumentException("Enter a different veined egg count.");
        if(hatched!=null) HatchRateCalculator.validateHatchingCounts(corrected,hatched);
        if(cleared||status==BatchStatus.DELIVERED){
            if(oldOccupied!=0) throw new IllegalArgumentException("Cleared or delivered batch has inconsistent occupied slots.");
            return 0;
        }
        // Before physical clearance, HatchTrack accounts for the candled eggs as occupied.
        return corrected;
    }
}
