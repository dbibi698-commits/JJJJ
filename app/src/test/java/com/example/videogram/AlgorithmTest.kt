package com.example.videogram
import org.junit.Assert.*
import org.junit.Test
class AlgorithmTest {
    @Test fun hashtagsParsed() { assertEquals(setOf("travel"), Algorithm.hashtags("hi #Travel")) }
    @Test fun eligibleBlocksHidden() { assertFalse(Algorithm.eligible("#spam", setOf("spam"), false)) }
    @Test fun completion() { assertTrue(Algorithm.completionScore(10, 10) > 0) }
    @Test fun usernameValid() { assertTrue(TechnicalEngine.validUsername("murshid.sk")) }
    @Test fun spamRisk() { assertEquals("beshi", TechnicalEngine.spamRisk("free money click here")) }
}
