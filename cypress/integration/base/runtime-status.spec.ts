const statusLink = '[data-cy="footer"] a[aria-label="Status Page"]';
const alertSelector = '[data-testid="pause-alert"]';

describe('Runtime status on the landing page', () => {
    it('shows a pause and clears it after a fresh configuration loads', () => {
        const message = 'Scheduled test pause';
        const url = 'https://config.secured.finance/*.json';
        cy.intercept('GET', url, { body: { pauseAlert: { message } } }).as(
            'paused'
        );
        cy.visit('/');
        cy.wait('@paused');
        cy.get(alertSelector)
            .should('be.visible')
            .and('have.attr', 'role', 'alert');
        cy.get(alertSelector).should('have.text', message);
        cy.get(statusLink)
            .should('be.visible')
            .and('contain.text', 'Temporarily Paused');

        cy.intercept('GET', url, { fixture: 'runtime-config.json' }).as(
            'online'
        );
        cy.reload();
        cy.wait('@online');
        cy.get(statusLink).should('be.visible').and('contain.text', 'Online');
        cy.get(alertSelector).should('not.exist');
    });
});
