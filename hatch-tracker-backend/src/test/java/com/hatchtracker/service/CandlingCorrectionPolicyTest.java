package com.hatchtracker.service;
import com.hatchtracker.enums.BatchStatus;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class CandlingCorrectionPolicyTest {
    @Test void increasesAndDecreases(){assertEquals(85,CandlingCorrectionPolicy.occupied(BatchStatus.CANDLED,false,100,80,85,null,80));assertEquals(60,CandlingCorrectionPolicy.occupied(BatchStatus.CANDLED,false,100,80,60,null,80));}
    @Test void supportsZero(){assertEquals(0,CandlingCorrectionPolicy.occupied(BatchStatus.CANDLED,false,100,80,0,null,80));}
    @Test void rejectsInvalidCounts(){for(int n:new int[]{-1,101,80})assertThrows(IllegalArgumentException.class,()->CandlingCorrectionPolicy.occupied(BatchStatus.CANDLED,false,100,80,n,null,80));}
    @Test void cannotUndercutHatching(){assertThrows(IllegalArgumentException.class,()->CandlingCorrectionPolicy.occupied(BatchStatus.HATCHED,true,100,80,59,60,0));}
    @Test void neverReopensClearedOrDelivered(){assertEquals(0,CandlingCorrectionPolicy.occupied(BatchStatus.HATCHED,true,100,80,85,60,0));assertEquals(0,CandlingCorrectionPolicy.occupied(BatchStatus.DELIVERED,true,100,80,70,60,0));}
    @Test void updatesUnclearedHatchedSlots(){assertEquals(85,CandlingCorrectionPolicy.occupied(BatchStatus.HATCHED,false,100,80,85,60,80));}
    @Test void requiresCandling(){assertThrows(IllegalArgumentException.class,()->CandlingCorrectionPolicy.occupied(BatchStatus.INCUBATING,false,100,80,85,null,100));}
}
