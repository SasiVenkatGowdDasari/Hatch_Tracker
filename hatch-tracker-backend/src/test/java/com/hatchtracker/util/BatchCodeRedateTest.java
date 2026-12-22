package com.hatchtracker.util;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.Set;
import static org.junit.jupiter.api.Assertions.*;
class BatchCodeRedateTest {
    private final LocalDate date=LocalDate.of(2026,12,9);
    @Test void preservesPrefix(){assertEquals("SVE-09-12-26",ProgressiveBatchCode.redate("SVE-11-12-26","Sasi","Venkat",date,x->false));}
    @Test void preservesNumericSuffix(){assertEquals("SV-09-12-26-02",ProgressiveBatchCode.redate("SV-11-12-26-02","Sasi","Venkat",date,x->false));}
    @Test void collisionUsesProgressiveAllocator(){assertEquals("SAV-09-12-26",ProgressiveBatchCode.redate("SV-11-12-26","Sasi","Venkat",date,Set.of("SV-09-12-26","SVE-09-12-26")::contains));}
    @Test void legacyCodeCanBeCorrected(){assertEquals("SV-09-12-26",ProgressiveBatchCode.redate("HT-261211-ABCD","Sasi","Venkat",date,x->false));}
    @Test void preservesPrefixDespiteNameEdit(){assertEquals("DS-09-12-26",ProgressiveBatchCode.redate("DS-11-12-26","New","Name",date,x->false));}
}
