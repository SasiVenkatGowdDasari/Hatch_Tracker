package com.hatchtracker.util;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.Set;
import static org.junit.jupiter.api.Assertions.*;
class BatchCodeRedateTest {
    private final LocalDate date=LocalDate.of(2026,12,9);
    @Test void preservesPrefix(){assertEquals("VSA - 09/12/26",ProgressiveBatchCode.redate("VSA - 11/12/26","Sai","Venkat",date,x->false));}
    @Test void preservesNumericSuffix(){assertEquals("VS - 09/12/26-02",ProgressiveBatchCode.redate("VS - 11/12/26-02","Sai","Venkat",date,x->false));}
    @Test void collisionUsesProgressiveAllocator(){assertEquals("VES - 09/12/26",ProgressiveBatchCode.redate("VS - 11/12/26","Sai","Venkat",date,Set.of("VS - 09/12/26","VSA - 09/12/26")::contains));}
    @Test void legacyCodeCanBeCorrected(){assertEquals("VS - 09/12/26",ProgressiveBatchCode.redate("HT-261211-ABCD","Sai","Venkat",date,x->false));}
    @Test void preservesPrefixDespiteNameEdit(){assertEquals("DS - 09/12/26",ProgressiveBatchCode.redate("DS - 11/12/26","New","Name",date,x->false));}
}
