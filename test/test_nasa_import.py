import unittest
from scripts.expand_nasa import NasaBuilder, us_subject, named_city_subject


class NasaImportTests(unittest.TestCase):
    def test_does_not_treat_rivers_or_provinces_as_city_subjects(self):
        self.assertFalse(named_city_subject('Paraná', 'The cities of Resistencia and Corrientes in Argentina on the Paraná River'))
        self.assertFalse(named_city_subject('Québec', 'Montreal, Quebec sits between the Prairies River and the St. Lawrence River'))
        self.assertTrue(named_city_subject('Montréal', 'Montreal, Quebec sits between two rivers'))
        self.assertTrue(named_city_subject('Québec', 'Quebec City in Canada'))

    def record(self, **changes):
        return {'nasa_id': 'iss074e0437596', 'center': 'JSC', 'media_type': 'image',
                'title': 'Paris, France, split by the river Seine',
                'description': 'Paris, France, pictured from the International Space Station. Credit: NASA/Chris Williams', **changes}

    def test_uses_only_iss_photographs_from_jsc(self):
        self.assertTrue(NasaBuilder.eligible(self.record()))
        self.assertFalse(NasaBuilder.eligible(self.record(media_type='video')))
        self.assertFalse(NasaBuilder.eligible(self.record(nasa_id='NHQ202409240004')))
        self.assertFalse(NasaBuilder.eligible(self.record(center='ESA')))

    def test_rejects_third_party_or_unclear_rights(self):
        for credit in ('Credit: JAXA', 'Credit: ESA', 'Copyright Photographer', 'Courtesy of Another Agency'):
            self.assertFalse(NasaBuilder.eligible(self.record(description=credit)), credit)

    def test_rejects_false_color_and_obstructed_or_disaster_views(self):
        for text in ('A false-color infrared view of Paris', 'Smoke from a wildfire over Paris', 'A docked spacecraft obscures the city', 'City view with solar arrays'):
            self.assertFalse(NasaBuilder.eligible(self.record(description=text)), text)

    def test_does_not_confuse_city_homonyms_or_state_names(self):
        texas = {'name': 'Arlington', 'countrycode': 'US', 'admin1code': 'TX', 'population': 400000}
        virginia = {'name': 'Arlington', 'countrycode': 'US', 'admin1code': 'VA', 'population': 238000}
        dc = {'name': 'Washington', 'countrycode': 'US', 'admin1code': 'DC', 'population': 700000}
        utah = {'name': 'Washington', 'countrycode': 'US', 'admin1code': 'UT', 'population': 28000}
        states = {'TX': {'name': 'Texas'}, 'VA': {'name': 'Virginia'}, 'DC': {'name': 'District of Columbia'}, 'UT': {'name': 'Utah'}}
        same = {'arlington': [texas, virginia], 'washington': [dc, utah]}
        self.assertIs(us_subject(texas, 'arlington virginia across the potomac river', same, states), virginia)
        self.assertIsNone(us_subject(dc, 'seatac south of seattle in the state of washington', same, states))
        self.assertIs(us_subject(dc, 'washington d c across from arlington virginia', same, states), dc)


if __name__ == '__main__': unittest.main()
